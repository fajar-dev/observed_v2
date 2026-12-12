import { unwrapApiResponse } from '#shared/transport/api-response'
import type { ApiResponse } from '#shared/transport/api-response'
import type { QueryResponse } from '#shared/domain/query'
import { streamedQueryRows } from '#shared/transport/query-rows'
import type { QueryBlock } from '#shared/transport/query-rows'
import { maximumBrowserQueryBytes } from '#shared/transport/query-stream'
import { QueryStreamDecoder } from './query-stream-decoder'

interface Decoded {
  preview?: QueryResponse
  blocks?: QueryBlock[]
  result?: Omit<QueryResponse, 'rows'>
  error?: string
}
/** One acknowledged chunk at a time bounds the worker mailbox and honors network backpressure. */
export async function readQueryStream(
  stream: ReadableStream<Uint8Array>,
  signal?: AbortSignal,
  onProgress?: (result: QueryResponse) => void
): Promise<QueryResponse> {
  const format = (
    stream as ReadableStream & { queryContentType?: string }
  ).queryContentType?.includes('application/json')
    ? 'json'
    : 'protobuf'
  const reader = stream.getReader()
  let worker: Worker | undefined
  let workerFailure: Error | undefined
  let fallback: QueryStreamDecoder | undefined
  let pending:
    | {
      resolve: (value: Decoded) => void
      reject: (error: Error) => void
    }
    | undefined

  if (format === 'protobuf') {
    try {
      worker = new Worker(new URL('../workers/query-stream.worker.ts', import.meta.url), {
        type: 'module'
      })
      worker.onmessage = (event: MessageEvent<Decoded>) => {
        const current = pending
        pending = undefined

        if (event.data.error) {
          current?.reject(new Error(event.data.error))
        } else {
          current?.resolve(event.data)
        }
      }

      worker.onerror = (event) => {
        event.preventDefault()
        workerFailure = new Error('Query decoding worker failed')
        pending?.reject(workerFailure)
        pending = undefined
      }

      worker.onmessageerror = () => {
        workerFailure = new Error('Query decoding worker returned an invalid message')
        pending?.reject(workerFailure)
        pending = undefined
      }
    } catch {
      fallback = new QueryStreamDecoder()
    }
  }

  const abort = () => {
    void reader.cancel().catch(() => {})
    pending?.reject(new DOMException('Query cancelled', 'AbortError'))
    pending = undefined
    worker?.terminate()
  }

  signal?.addEventListener('abort', abort, { once: true })
  const dispatch = async (bytes?: Uint8Array): Promise<Decoded> => {
    signal?.throwIfAborted()

    if (workerFailure) {
      throw workerFailure
    }

    if (fallback) {
      if (bytes) {
        const previous = fallback.preview()
        const blocks = fallback.push(bytes)

        return {
          blocks,
          preview: fallback.preview() !== previous ? fallback.preview() : undefined
        }
      }

      return {
        result: fallback.finish(),
        preview: fallback.preview()
      }
    }

    return new Promise((resolve, reject) => {
      pending = {
        resolve,
        reject
      }

      try {
        worker!.postMessage(bytes ? { bytes } : { finish: true }, bytes ? [bytes.buffer] : [])
      } catch (error) {
        pending = undefined
        reject(error)
      }
    })
  }

  const blocks: QueryBlock[] = []
  // JSON remains a compatibility response for proxies and older fixture servers, never the preferred transport.
  const json: Uint8Array[] = []
  let jsonBytes = 0

  try {
    signal?.throwIfAborted()

    while (true) {
      const chunk = await reader.read()

      if (chunk.done) {
        break
      }

      if (!chunk.value.length) {
        continue
      }

      if (format === 'json') {
        jsonBytes += chunk.value.length

        if (jsonBytes > maximumBrowserQueryBytes) {
          throw new Error('JSON query exceeds the browser memory budget')
        }

        json.push(chunk.value)
      } else {
        const decoded = await dispatch(chunk.value)
        blocks.push(...(decoded.blocks ?? []))

        if (decoded.preview && !decoded.preview.overview?.complete) {
          onProgress?.(decoded.preview)
        }
      }
    }

    signal?.throwIfAborted()

    if (format === 'json') {
      const result = unwrapApiResponse(
        JSON.parse(await new Blob(json as BlobPart[]).text()) as ApiResponse<QueryResponse>
      )

      if (
        !Array.isArray(result.rows)
        || !Array.isArray(result.columns)
        || typeof result.truncated !== 'boolean'
      ) {
        throw new Error('Invalid query JSON response')
      }

      return result
    }

    const decoded = await dispatch()

    return {
      ...decoded.result!,
      rows: decoded.preview?.rows ?? streamedQueryRows(blocks)
    }
  } finally {
    signal?.removeEventListener('abort', abort)
    worker?.terminate()
    await reader.cancel().catch(() => {})
  }
}
