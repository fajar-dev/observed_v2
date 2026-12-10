import { queryPresentationLimits } from '#shared/config/query-limits'
import { QueryOverviewBuilder } from '#shared/utils/query-overview'
import { mkdtemp, mkdir, open, rm } from 'node:fs/promises'
import type { FileHandle } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import {
  encodeQueryBatch,
  decodeQueryBatch,
  QueryFrameReader
} from '#shared/transport/query-stream'
import type { QueryBatch } from '#shared/transport/query-stream'
import type { QueryResultStore } from '~~/server/domain/query-result-store'
import { ApplicationError } from '~~/server/domain/application-error'

interface Block {
  offset: number
  bytes: number
  row: number
  count: number
  min: number
  max: number
  summary: QueryBatch
  backing?: Entry
}
interface Entry {
  owner: string
  file: FileHandle
  path: string
  blocks: Block[]
  size: number
  logicalBytes: number
  count: number
  pins: number
  retired: boolean
  detached?: boolean
  completed: boolean
  expires: number
  metadata?: QueryBatch
  readers: number
}
/** Private, short-lived exact results. Disk and metadata retention are bounded; incomplete files are removed. */
export class DiskQueryResultStore implements QueryResultStore {
  private directory?: Promise<string>

  private readonly entries = new Map<string, Entry>()

  private bytes = 0

  private readonly timer: ReturnType<typeof setInterval>

  constructor(
    private readonly root = tmpdir(),
    private readonly capacity: number = queryPresentationLimits.storageBytes,
    private readonly perResult: number = queryPresentationLimits.snapshotBytes,
    private readonly ttl: number = queryPresentationLimits.snapshotTtlMs,
    private readonly now = Date.now
  ) {
    this.timer = setInterval(() => {
      void this.sweep().catch(() => {})
    }, queryPresentationLimits.sweepIntervalMs)
    this.timer.unref?.()
  }

  private async sweep() {
    for (const [id, entry] of this.entries) {
      if (entry.completed && entry.expires <= this.now() && !entry.readers) {
        await this.discard(id)
      }
    }
  }

  async create(owner: string) {
    await this.sweep()

    while (this.entries.size >= queryPresentationLimits.snapshots) {
      const victim = [...this.entries].find(([, entry]) => entry.completed && !entry.readers)

      if (!victim) {
        throw new ApplicationError({
          statusCode: 503,
          statusMessage: 'Temporary query storage is busy. Try again shortly.'
        })
      }

      await this.discard(victim[0])
    }

    this.directory ??= (async () => {
      await mkdir(this.root, { recursive: true })

      return mkdtemp(join(this.root, 'observed-query-'))
    })()
    const directory = await this.directory
    const id = randomUUID()
    const path = join(directory, id)
    const file = await open(path, 'wx+', 0o600)
    this.entries.set(id, {
      owner,
      file,
      path,
      blocks: [],
      size: 0,
      logicalBytes: 0,
      pins: 0,
      retired: false,
      count: 0,
      completed: false,
      expires: 0,
      readers: 0
    })

    return { id }
  }

  async append(id: string, batch: QueryBatch) {
    const entry = this.entries.get(id)

    if (!entry || entry.completed) {
      throw new Error('Query result is not writable')
    }

    const bytes = encodeQueryBatch(batch)

    if (entry.logicalBytes + bytes.length > this.perResult) {
      throw new ApplicationError({
        statusCode: 422,
        statusMessage:
          'Query result exceeds temporary storage capacity. Select a shorter range or explicitly aggregate the query.'
      })
    }

    const builder = new QueryOverviewBuilder(undefined, 1)
    builder.add(batch)
    const summary = builder.snapshot()
    let min = Infinity
    let max = -Infinity

    for (const row of batch.rows) {
      const time = Date.parse(String(row._time ?? row.time ?? ''))

      if (!Number.isFinite(time)) {
        min = NaN
        max = NaN
        break
      }

      min = Math.min(min, time)
      max = Math.max(max, time)
    }

    while (this.bytes + bytes.length > this.capacity) {
      const victim = [...this.entries].find(
        ([key, item]) => key !== id && item.completed && !item.readers
      )

      if (!victim) {
        throw new ApplicationError({
          statusCode: 503,
          statusMessage: 'Temporary query storage is full. Try again shortly.'
        })
      }

      await this.discard(victim[0])
    }

    this.bytes += bytes.length

    try {
      let written = 0

      while (written < bytes.length) {
        const result = await entry.file.write(
          bytes,
          written,
          bytes.length - written,
          entry.size + written
        )

        if (!result.bytesWritten) {
          throw new Error('Query result write failed')
        }

        written += result.bytesWritten
      }
    } catch (error) {
      this.bytes -= bytes.length

      throw error
    }

    entry.blocks.push({
      offset: entry.size,
      bytes: bytes.length,
      row: entry.count,
      count: batch.rows.length,
      min,
      max,
      summary
    })
    entry.size += bytes.length
    entry.logicalBytes += bytes.length
    entry.count += batch.rows.length

    if (batch.complete) {
      entry.metadata = {
        ...batch,
        rows: []
      }
    }

    return summary
  }

  /** Share immutable interior blocks and rewrite only the two moving boundaries. */
  async* retain(
    target: string,
    source: string,
    owner: string,
    from: number,
    to: number,
    includeFrom: boolean,
    includeTo: boolean,
    signal?: AbortSignal,
    canSummarize?: (from: number, to: number) => boolean
  ) {
    const original = this.entry(source, owner)
    const result = this.entries.get(target)

    if (!result || result.completed || result.owner !== owner) {
      throw new Error('Invalid rolling result target')
    }

    original.readers++

    try {
      const inside = (time: number) =>
        (includeFrom ? time >= from : time > from) && (includeTo ? time <= to : time < to)

      for (const block of original.blocks) {
        signal?.throwIfAborted()

        if (!block.count) {
          continue
        }

        if (!Number.isFinite(block.min) || !Number.isFinite(block.max)) {
          throw new ApplicationError({
            statusCode: 409,
            code: 'ROLLING_UNSUPPORTED',
            statusMessage: 'Cached rows cannot be updated incrementally'
          })
        }

        if (
          block.max < from
          || block.min > to
          || (!includeFrom && block.max === from)
          || (!includeTo && block.min === to)
        ) {
          continue
        }

        if (inside(block.min) && inside(block.max)) {
          if (result.logicalBytes + block.bytes > this.perResult) {
            throw new ApplicationError({
              statusCode: 422,
              statusMessage:
                'Query result exceeds temporary storage capacity. Select a shorter range or explicitly aggregate the query.'
            })
          }

          const backing = block.backing ?? original
          backing.pins++
          result.blocks.push({
            ...block,
            row: result.count,
            backing
          })
          result.count += block.count
          result.logicalBytes += block.bytes
          yield canSummarize?.(block.min, block.max)
            ? block.summary
            : await this.block(original, block)
        } else {
          const batch = await this.block(original, block)
          const rows = batch.rows.filter(row => inside(Date.parse(String(row._time ?? row.time))))

          if (rows.length) {
            const retained = {
              ...batch,
              rows,
              complete: false
            }
            await this.append(target, retained)
            yield retained
          }
        }
      }
    } finally {
      original.readers--
      await this.release(original)
    }
  }

  async complete(id: string) {
    const entry = this.entries.get(id)

    if (!entry?.metadata?.complete || entry.metadata.rowCount !== entry.count) {
      throw new Error('Query result did not complete')
    }

    entry.completed = true
    entry.expires = this.now() + this.ttl
  }

  private entry(id: string, owner: string) {
    const entry = this.entries.get(id)

    if (!entry || !entry.completed || entry.expires <= this.now() || entry.owner !== owner) {
      throw new ApplicationError({
        statusCode: 410,
        code: 'QUERY_RESULT_EXPIRED',
        statusMessage: 'Query result expired. Run the query again.'
      })
    }

    return entry
  }

  private async block(entry: Entry, block: Entry['blocks'][number]) {
    const bytes = new Uint8Array(block.bytes)
    let read = 0

    while (read < bytes.length) {
      const value = await (block.backing ?? entry).file.read(
        bytes,
        read,
        bytes.length - read,
        block.offset + read
      )

      if (!value.bytesRead) {
        throw new Error('Stored query result is incomplete')
      }

      read += value.bytesRead
    }

    return decodeQueryBatch(new QueryFrameReader().push(bytes)[0]!)
  }

  async read(id: string, owner: string, offset: number, limit: number) {
    const entry = this.entry(id, owner)
    entry.readers++

    try {
      const rows: QueryBatch['rows'] = []

      for (const block of entry.blocks) {
        if (!block.count || block.row + block.count <= offset) {
          continue
        }

        if (block.row >= offset + limit) {
          break
        }

        const batch = await this.block(entry, block)
        rows.push(
          ...batch.rows.slice(
            Math.max(0, offset - block.row),
            Math.min(block.count, offset + limit - block.row)
          )
        )
      }

      return {
        ...entry.metadata!,
        rows,
        rowCount: entry.count
      }
    } finally {
      entry.readers--
      await this.release(entry)
    }
  }

  async* scan(id: string, owner: string, signal?: AbortSignal) {
    const entry = this.entry(id, owner)
    entry.readers++

    try {
      for (const block of entry.blocks) {
        signal?.throwIfAborted()
        yield await this.block(entry, block)
      }
    } finally {
      entry.readers--
      await this.release(entry)
    }
  }

  async discard(id: string) {
    const entry = this.entries.get(id)

    if (!entry) {
      return
    }

    this.entries.delete(id)
    entry.retired = true
    await this.release(entry)
  }

  private async release(entry: Entry) {
    if (!entry.retired || entry.readers) {
      return
    }

    if (!entry.detached) {
      entry.detached = true
      const blocks = entry.blocks
      entry.blocks = []

      for (const block of blocks) {
        if (block.backing) {
          block.backing.pins--
          await this.release(block.backing)
        }
      }
    }

    if (entry.pins || entry.size < 0) {
      return
    }

    this.bytes -= entry.size
    entry.size = -1
    await entry.file.close().catch(() => {})
    await rm(entry.path, { force: true })
  }

  async close() {
    clearInterval(this.timer)

    for (const id of this.entries.keys()) {
      await this.discard(id)
    }

    if (this.directory) {
      await rm(await this.directory, {
        recursive: true,
        force: true
      })
    }
  }
}
