import type { CustomFetch } from 'openid-client'

/** Bound discovery/JWKS responses and refuse redirects; tokens and metadata never enter application logs. */
export const identityFetch: CustomFetch = async (input, init) => {
  const url = new URL(String(input))

  if (
    url.protocol !== 'https:'
    && !(url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))
  ) {
    throw new Error('Identity endpoints require HTTPS')
  }

  const response = await fetch(input, {
    ...init,
    body: init?.body instanceof Uint8Array ? new Uint8Array(init.body).buffer : init?.body,
    redirect: 'error',
    signal: init?.signal
      ? AbortSignal.any([init.signal, AbortSignal.timeout(15000)])
      : AbortSignal.timeout(15000)
  })
  const reader = response.body?.getReader()
  const chunks: Uint8Array[] = []
  let size = 0

  try {
    while (reader) {
      const { value, done } = await reader.read()

      if (done) {
        break
      }

      size += value.byteLength

      if (size > 1024 * 1024) {
        throw new Error('Identity response is too large')
      }

      chunks.push(value)
    }
  } finally {
    await reader?.cancel().catch(() => {})
  }

  return new Response(Buffer.concat(chunks), {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers
  })
}
