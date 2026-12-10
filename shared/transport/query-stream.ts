import protobuf from 'protobufjs/minimal.js'
import type { Cell, QueryResponse } from '../domain/query'

export const queryOverviewType = 'application/vnd.observed.query.overview.v1+protobuf'
export const queryStreamType = 'application/vnd.observed.query.v1+protobuf'
export const maximumFrameBytes = 4 * 1024 * 1024
export const maximumBrowserQueryBytes = 256 * 1024 * 1024
export interface QueryBatch {
  overview?: import('../domain/query-overview').QueryOverview
  replace?: boolean
  rows: QueryResponse['rows']
  columns: string[]
  complete?: boolean
  duration?: number
  timeRange?: QueryResponse['timeRange']
  error?: string
  status?: number
  rowCount?: number
}

/** Codec for query-stream.proto. Values retain double precision and explicit absent/null cells. */
export function encodeQueryBatch(batch: QueryBatch): Uint8Array {
  const writer = protobuf.Writer.create().uint32(8).uint32(1)
  const dictionary = new Map<string, number>()

  for (const row of batch.rows) {
    for (const value of Object.values(row)) {
      if (typeof value === 'string' && !dictionary.has(value)) {
        dictionary.set(value, dictionary.size)
      }
    }
  }

  for (const column of batch.columns) {
    writer.uint32(18).string(column)
  }

  for (const text of dictionary.keys()) {
    writer.uint32(26).string(text)
  }

  for (const row of batch.rows) {
    writer.uint32(34).fork()

    for (const column of batch.columns) {
      writer.uint32(10).fork()
      const value = row[column]

      if (typeof value === 'number') {
        writer.uint32(9).double(value)
      } else if (typeof value === 'string') {
        writer.uint32(16).uint32(dictionary.get(value)!)
      } else if (typeof value === 'boolean') {
        writer.uint32(24).bool(value)
      } else if (!Object.hasOwn(row, column)) {
        writer.uint32(32).bool(true)
      }

      writer.ldelim()
    }

    writer.ldelim()
  }

  if (batch.complete) {
    writer.uint32(40).bool(true)
  }

  if (batch.duration !== undefined) {
    writer.uint32(49).double(batch.duration)
  }

  if (batch.timeRange) {
    writer.uint32(58).string(batch.timeRange.from).uint32(66).string(batch.timeRange.to)
  }

  if (batch.error) {
    writer.uint32(74).string(batch.error)
  }

  if (batch.status) {
    writer.uint32(80).uint32(batch.status)
  }

  if (batch.rowCount !== undefined) {
    writer.uint32(89).double(batch.rowCount)
  }

  if (batch.overview) {
    writer.uint32(98).string(JSON.stringify(batch.overview))
  }

  if (batch.replace) {
    writer.uint32(104).bool(true)
  }

  const body = writer.finish()

  if (body.length > maximumFrameBytes) {
    throw new Error('Query frame exceeds the transport capacity')
  }

  return protobuf.Writer.create().uint32(body.length).raw(body).finish()
}

export function decodeQueryBatch(bytes: Uint8Array): QueryBatch {
  const reader = protobuf.Reader.create(bytes)
  const columns: string[] = []
  const dictionary: string[] = []
  const rows: QueryResponse['rows'] = []
  const batch: QueryBatch = {
    columns,
    rows
  }
  let version = 0
  let from = ''
  let to = ''

  while (reader.pos < reader.len) {
    const tag = reader.uint32()

    switch (tag >>> 3) {
      case 1:
        version = reader.uint32()
        break
      case 2:
        columns.push(reader.string())
        break
      case 3:
        dictionary.push(reader.string())
        break
      case 4: {
        const length = reader.uint32()
        const end = reader.pos + length
        const row: Record<string, Cell> = Object.create(null)
        let position = 0

        while (reader.pos < end) {
          const rowTag = reader.uint32()

          if (rowTag !== 10) {
            reader.skipType(rowTag & 7)
            continue
          }

          const cellLength = reader.uint32()
          const cellEnd = reader.pos + cellLength
          let value: Cell = null
          let absent = false

          while (reader.pos < cellEnd) {
            const cellTag = reader.uint32()

            switch (cellTag >>> 3) {
              case 1:
                value = reader.double()
                break
              case 2: {
                const index = reader.uint32()

                if (index >= dictionary.length) {
                  throw new Error('Invalid query string dictionary')
                }

                value = dictionary[index]!
                break
              }

              case 3:
                value = reader.bool()
                break
              case 4:
                absent = reader.bool()
                break
              default:
                reader.skipType(cellTag & 7)
            }
          }

          if (reader.pos !== cellEnd || position >= columns.length) {
            throw new Error('Invalid query cell')
          }

          if (!absent) {
            row[columns[position]!] = value
          }

          position++
        }

        if (reader.pos !== end || position !== columns.length) {
          throw new Error('Invalid query row')
        }

        rows.push(row)
        break
      }

      case 5:
        batch.complete = reader.bool()
        break
      case 6:
        batch.duration = reader.double()
        break
      case 7:
        from = reader.string()
        break
      case 8:
        to = reader.string()
        break
      case 9:
        batch.error = reader.string()
        break
      case 10:
        batch.status = reader.uint32()
        break
      case 11:
        batch.rowCount = reader.double()
        break
      case 12:
        batch.overview = JSON.parse(reader.string())
        break
      case 13:
        batch.replace = reader.bool()
        break
      default:
        reader.skipType(tag & 7)
    }
  }

  if (version !== 1) {
    throw new Error('Unsupported query stream version')
  }

  if (from && to) {
    batch.timeRange = {
      from,
      to
    }
  }

  return batch
}

/** Assemble bounded messages across arbitrary HTTP chunk and varint boundaries. */
export class QueryFrameReader {
  private buffer = new Uint8Array(0)

  push(chunk: Uint8Array): Uint8Array[] {
    const joined = new Uint8Array(this.buffer.length + chunk.length)
    joined.set(this.buffer)
    joined.set(chunk, this.buffer.length)
    let offset = 0
    const frames: Uint8Array[] = []

    while (offset < joined.length) {
      let length = 0
      let count = 0
      let ready = false

      while (offset + count < joined.length && count < 5) {
        const byte = joined[offset + count]!
        length += (byte & 127) * 2 ** (count * 7)
        count++

        if (!(byte & 128)) {
          ready = true
          break
        }
      }

      if (count === 5 && (!ready || length > 0xffffffff)) {
        throw new Error('Invalid query frame length')
      }

      if (!ready) {
        break
      }

      if (length > maximumFrameBytes) {
        throw new Error('Query frame exceeds the transport capacity')
      }

      if (offset + count + length > joined.length) {
        break
      }

      frames.push(joined.slice(offset + count, offset + count + length))
      offset += count + length
    }

    this.buffer = joined.slice(offset)

    if (this.buffer.length > maximumFrameBytes + 5) {
      throw new Error('Query frame exceeds the transport capacity')
    }

    return frames
  }

  finish() {
    if (this.buffer.length) {
      throw new Error('Query stream ended inside a message')
    }
  }
}
