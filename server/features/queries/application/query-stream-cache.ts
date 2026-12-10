import type { QueryRequest } from '#shared/domain/query'
import type { QueryBatch } from '#shared/transport/query-stream'
import { ApplicationError } from '~~/server/domain/application-error'

interface Entry {
  batches: QueryBatch[]
  bytes: number
  expires: number
}

/** Complete small streams only; oversized, cancelled and failed executions are never retained. */
export class QueryStreamCache {
  private readonly entries = new Map<string, Entry>()

  private readonly waiters: (() => void)[] = []

  private active = 0

  private bytes = 0

  private generation = 0

  constructor(
    private readonly now = Date.now,
    private readonly capacity = 32 * 1024 * 1024,
    private readonly ttl = 2000,
    private readonly concurrency = 4,
    private readonly queueLimit = 64
  ) {}

  clear() {
    this.generation++
    this.entries.clear()
    this.bytes = 0
  }

  async* run(
    input: QueryRequest,
    execute: () => AsyncIterable<QueryBatch>,
    signal?: AbortSignal,
    options: { cache?: boolean } = {}
  ): AsyncGenerator<QueryBatch> {
    const key = JSON.stringify([
      input.dataSourceId,
      input.query,
      input.range,
      input.from,
      input.to,
      Object.entries(input.variables ?? {}).sort(([a], [b]) => a.localeCompare(b))
    ])
    signal?.throwIfAborted()

    for (const [id, entry] of this.entries) {
      if (entry.expires <= this.now()) {
        this.remove(id)
      }
    }

    const cacheable = options.cache !== false
    const cached = cacheable ? this.entries.get(key) : undefined

    if (cached) {
      this.entries.delete(key)
      this.entries.set(key, cached)

      for (const batch of cached.batches) {
        signal?.throwIfAborted()
        yield batch
      }

      return
    }

    if (this.active >= this.concurrency) {
      if (this.waiters.length >= this.queueLimit) {
        throw new ApplicationError({
          statusCode: 503,
          statusMessage: 'Query capacity is busy. Try again shortly.'
        })
      }

      await new Promise<void>((resolve, reject) => {
        const ready = () => {
          signal?.removeEventListener('abort', abort)
          resolve()
        }

        const abort = () => {
          const index = this.waiters.indexOf(ready)

          if (index >= 0) {
            this.waiters.splice(index, 1)
          }

          reject(signal?.reason)
        }

        this.waiters.push(ready)
        signal?.addEventListener('abort', abort, { once: true })
      })
    } else {
      this.active++
    }

    const generation = this.generation
    let retained: QueryBatch[] = []
    let bytes = cacheable ? key.length * 2 : this.capacity + 1
    let complete = false

    try {
      signal?.throwIfAborted()

      for await (const batch of execute()) {
        signal?.throwIfAborted()

        if (bytes <= this.capacity) {
          bytes += batch.columns.reduce((total, value) => total + value.length * 2 + 32, 256)

          for (const row of batch.rows) {
            bytes += 64

            for (const [name, value] of Object.entries(row)) {
              bytes += name.length * 2 + 32 + (typeof value === 'string' ? value.length * 2 : 8)
            }
          }

          if (bytes <= this.capacity) {
            retained.push(batch)
          } else {
            retained = []
          }
        }

        if (batch.error) {
          throw new Error(batch.error)
        }

        complete = !!batch.complete
        yield batch
      }

      if (complete && retained.length && generation === this.generation) {
        this.remove(key)

        while (this.bytes + bytes > this.capacity && this.entries.size) {
          this.remove(this.entries.keys().next().value!)
        }

        this.entries.set(key, {
          batches: retained,
          bytes,
          expires: this.now() + this.ttl
        })
        this.bytes += bytes
      }
    } finally {
      const next = this.waiters.shift()

      if (next) {
        next()
      } else {
        this.active--
      }
    }
  }

  private remove(key: string) {
    const entry = this.entries.get(key)

    if (entry) {
      this.bytes -= entry.bytes
      this.entries.delete(key)
    }
  }
}
