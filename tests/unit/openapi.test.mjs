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
  assert.deepEqual(paths['/api/auth/refresh'].post.security, [{ RefreshCookie: [] }])
  assert.deepEqual(paths['/api/auth/mfa/verify'].post.security, [])
  assert.deepEqual(document.security, [{ AccessBearer: [] }, { AccessCookie: [] }])
  assert.equal(document.components.securitySchemes.ExternalApiKey.name, 'x-api-key')
  assert.ok(
    paths['/api/dashboards'].get.security.some(item => Object.hasOwn(item, 'ExternalApiKey'))
  )
  assert.equal(paths['/api/auth/me'].get['x-api-key-access'], false)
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
  assert.ok(paths['/api/notifications/stream'].get.responses['200'].content['text/event-stream'])
  assert.ok(paths['/api/dashboards/{id}'].delete.responses['200'])
  assert.deepEqual(paths['/api/dashboards/{id}/diagnostics'].post['x-roles'], [
    'admin',
    'editor',
    'viewer'
  ])
  assert.deepEqual(paths['/api/alert-hooks'].get['x-roles'], ['admin'])
  assert.deepEqual(
    schemas.SignInResult.oneOf.map(item => item.$ref),
    ['#/components/schemas/AuthCredentials', '#/components/schemas/MfaChallenge']
  )
})

test('table pagination, complete minimal option arrays and the root health route are distinct contracts', () => {
  const { paths, components } = buildDocument()
  assert.ok(paths['/health'].get)
  assert.ok(paths['/api/config'].get)
  assert.equal(paths['/api/auth/time-zone'], undefined)
  assert.equal(paths['/api/health'], undefined)
  assert.ok(Object.keys(paths).every(path => path === '/health' || path.startsWith('/api/')))
  assert.ok(!Object.keys(paths).some(path => path.includes('/observe/')))
  const dashboardList = paths['/api/dashboards'].get
  assert.ok(dashboardList.parameters.some(parameter => parameter.name === 'page'))
  assert.ok(dashboardList.parameters.some(parameter => parameter.name === 'q'))
  assert.equal(
    dashboardList.responses['200'].content['application/json'].schema.properties.data.$ref,
    '#/components/schemas/DashboardPage'
  )
  const sourceOptions = paths['/api/data-sources/options'].get
  assert.equal(sourceOptions.parameters?.length ?? 0, 0)
  assert.equal(
    sourceOptions.responses['200'].content['application/json'].schema.properties.data.type,
    'array'
  )
  assert.deepEqual(Object.keys(components.schemas.DataSourceOption.properties).sort(), [
    'id',
    'name',
    'queryLanguage'
  ])
  assert.equal(components.schemas.DashboardSummary.properties.panels, undefined)
  assert.equal(components.schemas.DashboardVersionSummary.properties.snapshot, undefined)
  assert.equal(components.schemas.AlertRuleSummary.properties.dataSourceId, undefined)
})
