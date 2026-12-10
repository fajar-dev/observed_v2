import { ApplicationError } from '~~/server/domain/application-error'

export interface RemoteLimits {
  maxBytes?: number
  timeoutMs?: number
}

export async function readRemote(url: URL, options: RequestInit = {}, limits: RemoteLimits = {}) {
  let response: Response

  try {
    response = await fetch(url, {
      ...options,
      redirect: 'error',
      signal: AbortSignal.timeout(limits.timeoutMs ?? 12000)
    })
  } catch {
    throw new ApplicationError({
      statusCode: 502,
      statusMessage: 'Remote service could not be reached'
    })
  }

  if (!response.body) {
    if (!response.ok) {
      throw new ApplicationError({
        statusCode: 502,
        statusMessage: `Remote service returned HTTP ${response.status}`
      })
    }

    return ''
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let result = ''
  let size = 0

  try {
    while (true) {
      const { value, done } = await reader.read()

      if (done) {
        break
      }

      size += value.byteLength

      if (size > (limits.maxBytes ?? 8 * 1024 * 1024)) {
        throw new ApplicationError({
          statusCode: 502,
          code: 'REMOTE_RESPONSE_TOO_LARGE',
          statusMessage: `Remote response exceeded ${(limits.maxBytes ?? 8 * 1024 * 1024) / 1024 / 1024} MB`
        })
      }

      result += decoder.decode(value, { stream: true })
    }

    result += decoder.decode()
  } catch (error) {
    if (error instanceof ApplicationError) {
      throw error
    }

    throw new ApplicationError({
      statusCode: 502,
      statusMessage: 'Remote response could not be read. The service disconnected or timed out.',
      cause: error
    })
  } finally {
    await reader.cancel().catch(() => {})
  }

  if (!response.ok) {
    let message: string | undefined

    try {
      const body = JSON.parse(result) as {
        message?: unknown
        error?: unknown
      }
      const detail = body.message ?? body.error

      if (typeof detail === 'string') {
        message = detail.slice(0, 1500)
      }
    } catch {
      // Non-JSON upstream responses still expose their HTTP status.
    }

    throw new ApplicationError({
      statusCode: 502,
      statusMessage: `Remote service returned HTTP ${response.status}`,
      ...(message ? { data: { message } } : {})
    })
  }

  return result
}
