import type { QueryRequest, QueryResponse } from '#shared/domain/query'
import { ApplicationError } from '~~/server/domain/application-error'

interface Entry {
  result: QueryResponse
  expires: number
  bytes: number
}

/** Display-only single flight, bounded concurrency and short-lived LRU cache; alerts bypass it. */
export class DisplayQueryCoordinator {
  private readonly entries = new Map<string, Entry>()

  private readonly inflight = new Map<string, Promise<QueryResponse>>()

  private readonly waiting: (() => void)[] = []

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
    this.inflight.clear()
    this.bytes = 0
  }

  run(input: QueryRequest, execute: () => Promise<QueryResponse>) {
    const key = JSON.stringify([
      input.dataSourceId,
      input.query,
      input.range,
      input.from,
      input.to,
      Object.entries(input.variables ?? {}).sort(([a], [b]) => a.localeCompare(b))
    ])

    for (const [entryKey, entry] of this.entries) {
      if (entry.expires <= this.now()) {
        this.remove(entryKey)
      }
    }

    const cached = this.entries.get(key)

    if (cached) {
      this.entries.delete(key)
      this.entries.set(key, cached)

      return Promise.resolve(cached.result)
    }

    const running = this.inflight.get(key)

    if (running) {
      return running
    }

    if (this.active >= this.concurrency && this.waiting.length >= this.queueLimit) {
      return Promise.reject(
        new ApplicationError({
          statusCode: 503,
          statusMessage: 'Query capacity is busy. Try again shortly.'
        })
      )
    }

    const generation = this.generation
    const task = this.execute(execute)
      .then((result) => {
        if (generation === this.generation && !result.truncated) {
          this.remember(key, result)
        }

        return result
      })
      .finally(() => {
        if (this.inflight.get(key) === task) {
          this.inflight.delete(key)
        }
      })
    this.inflight.set(key, task)

    return task
  }

  private async execute(operation: () => Promise<QueryResponse>) {
    if (this.active >= this.concurrency) {
      await new Promise<void>(resolve => this.waiting.push(resolve))
    } else {
      this.active++
    }

    try {
      return await operation()
    } finally {
      const next = this.waiting.shift()

      if (next) {
        next()
      } else {
        this.active--
      }
    }
  }

  private remember(key: string, result: QueryResponse) {
    let bytes =
      key.length * 2
      + 256
      + result.columns.reduce((total, column) => total + column.length * 2 + 16, 0)

    for (const row of result.rows) {
      bytes += 64

      for (const [name, value] of Object.entries(row)) {
        bytes += name.length * 2 + 32 + (typeof value === 'string' ? value.length * 2 : 8)
      }

      if (bytes > this.capacity) {
        return
      }
    }

    this.remove(key)

    while (this.bytes + bytes > this.capacity && this.entries.size) {
      this.remove(this.entries.keys().next().value!)
    }

    this.entries.set(key, {
      result,
      bytes,
      expires: this.now() + this.ttl
    })
    this.bytes += bytes
  }

  private remove(key: string) {
    const entry = this.entries.get(key)

    if (!entry) {
      return
    }

    this.bytes -= entry.bytes
    this.entries.delete(key)
  }
}
