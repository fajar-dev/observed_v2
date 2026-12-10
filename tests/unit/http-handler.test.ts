import { IncomingMessage, ServerResponse } from 'node:http'
import { Socket } from 'node:net'
import { createEvent, isError } from 'h3'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defineApplicationHandler } from '~~/server/http/application-handler'
import { ApplicationError } from '~~/server/domain/application-error'

function requestEvent() {
  const request = new IncomingMessage(new Socket())
  request.url = '/api/untracked'
  request.method = 'GET'
  request.headers.host = 'localhost'

  return createEvent(request, new ServerResponse(request))
}

test('expected application rejections become handled HTTP errors without losing their status', async () => {
  const handler = defineApplicationHandler(() => {
    throw new ApplicationError({
      statusCode: 409,
      statusMessage: 'Setup is already complete'
    })
  })
  await assert.rejects(handler(requestEvent()), (error: unknown) => {
    assert.ok(isError(error))
    assert.equal(error.statusCode, 409)
    assert.equal(error.statusMessage, 'Setup is already complete')
    assert.equal(error.unhandled, false)

    return true
  })
})

test('server failures and unexpected exceptions remain reportable', async () => {
  const cause = new Error('Database unavailable')
  const unavailable = defineApplicationHandler(() => {
    throw new ApplicationError({
      statusCode: 503,
      statusMessage: 'Try again shortly',
      cause
    })
  })
  await assert.rejects(unavailable(requestEvent()), (error: unknown) => {
    assert.ok(isError(error))
    assert.equal(error.unhandled, true)
    assert.equal(error.cause, cause)

    return true
  })
  const unexpected = defineApplicationHandler(() => {
    throw cause
  })
  await assert.rejects(unexpected(requestEvent()), error => error === cause)
})
