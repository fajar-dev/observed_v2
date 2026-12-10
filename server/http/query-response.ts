import { gzip } from 'node:zlib'
import { promisify } from 'node:util'
import { getHeader, getResponseHeader, setResponseHeader } from 'h3'
import type { H3Event } from 'h3'
import type { QueryResponse } from '#shared/domain/query'

const compress = promisify(gzip)

export function acceptsGzip(header = '') {
  const entries = header
    .toLowerCase()
    .split(',')
    .map(item => item.trim().split(';'))
  const match =
    entries.find(parts => parts[0] === 'gzip') ?? entries.find(parts => parts[0] === '*')

  if (!match) {
    return false
  }

  const quality = match.slice(1).find(part => part.trim().startsWith('q='))

  return quality === undefined || Number(quality.trim().slice(2)) > 0
}

/** Keep the JSON contract while compressing substantial query bodies for capable clients. */
export async function sendQueryResponse(event: H3Event, result: QueryResponse) {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const vary = String(getResponseHeader(event, 'Vary') ?? '')
    .split(',')
    .map(item => item.trim())
    .filter(Boolean)

  if (!vary.some(item => item.toLowerCase() === 'accept-encoding')) {
    vary.push('Accept-Encoding')
  }

  setResponseHeader(event, 'Vary', vary.join(', '))

  if (!acceptsGzip(getHeader(event, 'accept-encoding'))) {
    return result
  }

  const body = JSON.stringify(result)

  if (Buffer.byteLength(body) < 4096) {
    return result
  }

  const compressed = await compress(body, { level: 3 })

  if (compressed.byteLength >= Buffer.byteLength(body)) {
    return result
  }

  setResponseHeader(event, 'Content-Type', 'application/json; charset=utf-8')
  setResponseHeader(event, 'Content-Encoding', 'gzip')

  return compressed
}
