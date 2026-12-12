import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  formatApiSuccess,
  formatApiFailure,
  isApplicationApiPath
} from '../../server/http/response-formatter'
import { unwrapApiResponse } from '../../shared/transport/api-response'
import { apiErrorMessage } from '../../app/shared/http/api-error'

test('JSON envelopes retain arrays, pagination, falsy values and explicit empty command results', () => {
  for (const value of [
    null,
    false,
    0,
    [],
    {
      items: [],
      pagination: { total: 0 }
    }
  ]) {
    const response = formatApiSuccess(value)
    assert.equal(response.success, true)
    assert.equal(response.code, 200)
    assert.equal('error' in response, false)
    assert.equal(unwrapApiResponse(response), value)
  }

  assert.throws(() => unwrapApiResponse({ items: [] } as never), /Invalid API response/)
})

test('errors retain validation detail and sanitized call frames only inside error', () => {
  const response = formatApiFailure({
    statusCode: 422,
    statusMessage: 'Invalid input',
    data: {
      message: 'name · Required',
      secret: 'not-public'
    },
    stack:
      'Error: password=private\n    at validate (file.ts:1:1)\n    at token=private\nquery text'
  })
  assert.equal(response.success, false)
  assert.equal('data' in response, false)
  assert.equal(response.error.message, 'name · Required')
  assert.equal(response.error.stack.length, 2)
  assert.equal(JSON.stringify(response).includes('private'), false)
  assert.equal(apiErrorMessage({ data: response }), 'name · Required')
})

test('unexpected server errors hide raw upstream messages while retaining diagnostic call locations', () => {
  const failure = new Error('postgres://reader:private@database/customer-query')
  const result = formatApiFailure(failure)
  assert.equal(result.code, 500)
  assert.ok(result.error.stack.length)
  assert.equal(JSON.stringify(result).includes('customer-query'), false)
  assert.equal(apiErrorMessage({ data: result }), result.message)
  assert.equal(isApplicationApiPath('/health'), true)
  assert.equal(isApplicationApiPath('/api/unknown'), true)
  assert.equal(isApplicationApiPath('/api/_nuxt_icon/lucide.json'), false)
  assert.equal(isApplicationApiPath('/site.webmanifest'), false)
})

test('stream-negotiated JSON fallback unwraps the envelope and preserves small numeric samples', async () => {
  const { readQueryStream } =
    await import('../../app/features/queries/infrastructure/read-query-stream')
  const expected = {
    columns: ['value'],
    rows: [{ value: 0.00000001 }],
    duration: 1,
    truncated: false
  }
  const bytes = new TextEncoder().encode(JSON.stringify(formatApiSuccess(expected)))
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(bytes.slice(0, 17))
      controller.enqueue(bytes.slice(17))
      controller.close()
    }
  })
  Object.defineProperty(stream, 'queryContentType', { value: 'application/json; charset=utf-8' })
  assert.deepEqual(await readQueryStream(stream), expected)
})
