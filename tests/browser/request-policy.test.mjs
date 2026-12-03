import { test } from 'node:test'
import assert from 'node:assert/strict'
import { baseUrl } from './environment.mjs'

test('API accepts all origins and preflights while retaining authentication', async () => {
  for (const origin of [
    'https://external.example.test',
    'http://localhost:4000',
    'null',
    undefined
  ]) {
    const headers = {
      'Content-Type': 'application/json',
      'Sec-Fetch-Site': 'cross-site',
      ...(origin ? { Origin: origin } : {})
    }
    const response = await fetch(baseUrl + '/api/observe/auth/sign-in', {
      method: 'POST',
      headers,
      body: '{}'
    })
    assert.equal(response.status, 422, 'Origin must not block payload validation: ' + origin)

    if (origin) {
      assert.equal(response.headers.get('access-control-allow-origin'), origin)
      assert.equal(response.headers.get('access-control-allow-credentials'), 'true')
    }

    const protectedResponse = await fetch(baseUrl + '/api/observe/queries', {
      method: 'POST',
      headers,
      body: '{}'
    })
    assert.equal(protectedResponse.status, 401, 'Origin acceptance must not bypass authentication')
    assert.match(protectedResponse.headers.get('www-authenticate') || '', /^Bearer/)
  }

  const preflight = await fetch(baseUrl + '/api/observe/queries', {
    method: 'OPTIONS',
    headers: {
      'Origin': 'https://external.example.test',
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'authorization,content-type'
    }
  })
  assert.equal(preflight.status, 204)
  assert.equal(
    preflight.headers.get('access-control-allow-origin'),
    'https://external.example.test'
  )
  assert.ok(preflight.headers.get('access-control-allow-methods').includes('POST'))
  assert.ok(preflight.headers.get('access-control-allow-headers').includes('authorization'))
})

test('responses prevent framing and MIME sniffing, and JSON endpoints reject form payloads', async () => {
  for (const path of ['/', '/docs', '/api/observe/auth/config']) {
    const response = await fetch(baseUrl + path)
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff')
    assert.equal(response.headers.get('x-frame-options'), 'DENY')
    assert.ok(response.headers.get('content-security-policy').includes('frame-ancestors \'none\''))
    assert.equal(response.headers.get('referrer-policy'), 'strict-origin-when-cross-origin')
  }

  for (const contentType of [
    'text/plain',
    'application/x-www-form-urlencoded',
    'multipart/form-data'
  ]) {
    const response = await fetch(baseUrl + '/api/observe/auth/sign-in', {
      method: 'POST',
      headers: { 'Content-Type': contentType },
      body: '{}'
    })
    assert.equal(response.status, 415)
  }
})

test('JSON parsing rejects malformed and oversized bodies while accepting charset parameters', async () => {
  for (const [body, contentType, status] of [
    ['{}', 'application/json; charset=utf-8', 422],
    ['{', 'application/json', 400],
    [JSON.stringify({ padding: 'x'.repeat(2 * 1024 * 1024) }), 'application/json', 413]
  ]) {
    const response = await fetch(baseUrl + '/api/observe/auth/sign-in', {
      method: 'POST',
      headers: { 'Content-Type': contentType },
      body
    })
    assert.equal(response.status, status)
  }
})
