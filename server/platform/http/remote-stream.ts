import { ApplicationError } from '~~/server/domain/application-error'

/** Read successful upstream bodies with backpressure. Only failure details are buffered and bounded. */
export async function* streamRemote(
  url: URL,
  options: RequestInit,
  signal?: AbortSignal,
  timeoutMs = 120000
): AsyncGenerator<Uint8Array> {
  const timeout = AbortSignal.timeout(timeoutMs)
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined

  try {
    const response = await fetch(url, {
      ...options,
      redirect: 'error',
      signal: combined
    })

    if (!response.ok) {
      reader = response.body?.getReader()
      let detail = ''
      const decoder = new TextDecoder()

      while (reader && detail.length < 1500) {
        const chunk = await reader.read()

        if (chunk.done) {
          break
        }

        detail += decoder.decode(chunk.value.subarray(0, 1500), { stream: true })
      }

      let message = ''

      try {
        const body = JSON.parse(detail)
        message = String(body.message ?? body.error ?? '').slice(0, 1500)
      } catch {
        /* Unstructured upstream errors expose only the HTTP status. */
      }

      throw new ApplicationError({
        statusCode: 502,
        statusMessage: `Remote service returned HTTP ${response.status}`,
        ...(message ? { data: { message } } : {})
      })
    }

    if (!response.body) {
      throw new Error('Missing response body')
    }

    reader = response.body.getReader()

    while (true) {
      const chunk = await reader.read()

      if (chunk.done) {
        break
      }

      yield chunk.value
    }
  } catch (error) {
    if (signal?.aborted) {
      throw signal.reason
    }

    if (error instanceof ApplicationError) {
      throw error
    }

    throw new ApplicationError({
      statusCode: timeout.aborted ? 504 : 502,
      statusMessage: timeout.aborted
        ? 'InfluxDB query timed out'
        : 'InfluxDB response was interrupted or could not be read',
      cause: error
    })
  } finally {
    await reader?.cancel().catch(() => {})
  }
}
