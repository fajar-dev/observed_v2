/** Nitro's fetch-to-Node adapter drops empty headers; retain attempted key authentication. */
export function preserveApiKeyHeader(input: HeadersInit | undefined): Headers | undefined {
  const headers = new Headers(input)

  if (!headers.has('x-api-key') || headers.get('x-api-key') !== '') {
    return undefined
  }

  // Shorter than any valid configured key, so this always fails credential verification.
  headers.set('x-api-key', 'invalid-empty-api-key')

  return headers
}
