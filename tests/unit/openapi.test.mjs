import { test } from 'node:test'
import assert from 'node:assert/strict'
import { checkOpenApi } from '../../tooling/openapi/check.ts'
import { buildDocument } from '../../tooling/openapi/document.ts'

test('OpenAPI stays aligned with every HTTP handler, runtime request schema and synthetic example', () => {
  const result = checkOpenApi()
  assert.ok(result.operations > 0)
  assert.ok(result.schemas > 0)
})

test('OpenAPI preserves auth distinctions, sensitive-output boundaries and bigint replay cursors', () => {
  const document = buildDocument()
  const paths = document.paths
  assert.deepEqual(paths['/api/observe/auth/refresh'].post.security, [{ RefreshCookie: [] }])
  assert.deepEqual(paths['/api/observe/auth/mfa/verify'].post.security, [])
  assert.deepEqual(document.security, [{ AccessBearer: [] }, { AccessCookie: [] }])
  const schemas = document.components.schemas
  assert.equal(schemas.Cursor.type, 'string')
  assert.ok(schemas.Cursor.examples.includes('9007199254740993'))
  assert.equal(schemas.DataSource.properties.secret, undefined)

  for (const hook of schemas.AlertHook.oneOf ?? schemas.AlertHook.anyOf) {
    assert.equal(hook.properties.password, undefined)
    assert.equal(hook.properties.botToken, undefined)
    assert.equal(hook.properties.ciphertext, undefined)
  }

  assert.equal(schemas.AuthUser.properties.passwordHash, undefined)
  assert.equal(schemas.MfaStatus.properties.secret, undefined)
  assert.ok(
    paths['/api/observe/notifications/stream'].get.responses['200'].content['text/event-stream']
  )
  assert.ok(paths['/api/observe/dashboards/{id}'].delete.responses['204'])
  assert.deepEqual(paths['/api/observe/dashboards/{id}/diagnostics'].post['x-roles'], [
    'admin',
    'editor',
    'viewer'
  ])
  assert.deepEqual(paths['/api/observe/alert-hooks'].get['x-roles'], ['admin'])
  assert.deepEqual(
    schemas.SignInResult.oneOf.map(item => item.$ref),
    ['#/components/schemas/AuthCredentials', '#/components/schemas/MfaChallenge']
  )
})
