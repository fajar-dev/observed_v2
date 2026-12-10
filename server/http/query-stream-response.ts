import { getHeader, sendStream, setResponseHeader } from 'h3'
import type { H3Event } from 'h3'
import { createGzip, constants } from 'node:zlib'
import { Readable } from 'node:stream'
import type { QueryBatch } from '#shared/transport/query-stream'
import { encodeQueryBatch, queryStreamType } from '#shared/transport/query-stream'
import { ApplicationError } from '~~/server/domain/application-error'
import { acceptsGzip } from './query-response'

export async function sendQueryStream(
  event: H3Event,
  execute: (signal: AbortSignal) => AsyncIterable<QueryBatch>,
  contentType = queryStreamType
) {
  const controller = new AbortController()
  const disconnect = () => controller.abort(new DOMException('Query cancelled', 'AbortError'))
  event.node.res.once('close', disconnect)
  const iterator = execute(controller.signal)[Symbol.asyncIterator]()
  let first: IteratorResult<QueryBatch>

  try {
    first = await iterator.next()
  } catch (error) {
    event.node.res.removeListener('close', disconnect)
    await iterator.return?.()

    throw error
  }

  setResponseHeader(event, 'Content-Type', contentType)
  setResponseHeader(event, 'Cache-Control', 'no-store, no-transform')
  setResponseHeader(event, 'Vary', 'Accept, Accept-Encoding')
  setResponseHeader(event, 'X-Accel-Buffering', 'no')

  async function* frames() {
    try {
      let current = first

      while (!current.done) {
        yield encodeQueryBatch(current.value)
        current = await iterator.next()
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        yield encodeQueryBatch({
          rows: [],
          columns: [],
          error:
            error instanceof ApplicationError
              ? (error.data?.message ?? error.statusMessage)
              : 'Query stream failed before completion',
          status: error instanceof ApplicationError ? error.statusCode : 502
        })
      }
    } finally {
      controller.abort()
      await iterator.return?.()
      event.node.res.removeListener('close', disconnect)
    }
  }

  const stream = Readable.from(frames())

  if (!acceptsGzip(getHeader(event, 'accept-encoding'))) {
    return sendStream(event, stream)
  }

  setResponseHeader(event, 'Content-Encoding', 'gzip')
  const compressed = createGzip({
    level: 3,
    flush: constants.Z_SYNC_FLUSH
  })
  stream.on('error', error => compressed.destroy(error))
  compressed.once('close', () => stream.destroy())

  return sendStream(event, stream.pipe(compressed))
}
