import { test } from 'node:test'
import assert from 'node:assert/strict'
import { baseUrl } from './environment.mjs'

test('JSON formatter covers public, health, validation, authorization and unknown route responses', async () => {
  for (const [path, init, code] of [
    ['/api/auth/config', {}, 200],
    ['/api/config', {}, 200],
    ['/api/auth/session', {}, 200],
    ['/health', {}, 200],
    [
      '/api/auth/sign-in',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{}'
      },
      422
    ],
    [
      '/api/auth/sign-in',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{'
      },
      400
    ],
    ['/api/dashboards', {}, 401],
    ['/api/auth/missing-endpoint?token=synthetic-private-value', {}, 401]
  ]) {
    const response = await fetch(baseUrl + path, init)
    assert.equal(response.status, code)
    assert.match(response.headers.get('content-type'), /application\/json/)
    const body = await response.json()
    assert.deepEqual(
      Object.keys(body).sort(),
      (code < 400
        ? ['success', 'code', 'message', 'data']
        : ['success', 'code', 'message', 'error']
      ).sort()
    )
    assert.equal(body.code, code)
    assert.equal(body.success, code < 400)
    assert.equal(typeof body.message, 'string')

    if (code >= 400) {
      assert.ok(Array.isArray(body.error.stack))
      assert.equal(JSON.stringify(body).includes('synthetic-private-value'), false)

      if (code !== 401) {
        assert.ok(body.error.stack.length)
      }
    }
  }
})
