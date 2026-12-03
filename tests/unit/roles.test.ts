import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { AuthUser } from '#shared/domain/auth'
import { canEdit, roles } from '#shared/domain/auth'
import { HttpAccessPolicy, isAllowed } from '~~/server/http/access-policy'

const content = [
  'dashboards',
  'dashboards/example',
  'dashboards/example/versions',
  'alert-rules',
  'alert-rules/example',
  'notifications',
  'notifications/stream'
]

test('every role can view all monitoring content without resource grants', () => {
  const policy = new HttpAccessPolicy()

  for (const role of roles) {
    const user = { role } as AuthUser

    for (const path of content) {
      assert.doesNotThrow(() => policy.assertRoute(user, path, 'GET'), role + ': ' + path)
    }

    for (const path of ['queries', 'variables/resolve', 'dashboards/example/diagnostics']) {
      assert.doesNotThrow(() => policy.assertRoute(user, path, 'POST'))
    }
  }
})

test('editors and administrators manage any dashboard or alert while viewers cannot mutate content', () => {
  const policy = new HttpAccessPolicy()

  for (const role of roles) {
    for (const [path, method] of [
      ['dashboards', 'POST'],
      ['dashboards/example', 'PUT'],
      ['dashboards/example', 'DELETE'],
      ['dashboard-imports/preview', 'POST'],
      ['alert-rules', 'POST'],
      ['alert-rules/example', 'PUT'],
      ['alert-rules/example', 'DELETE'],
      ['alert-rules/preview', 'POST'],
      ['alert-rules/example/evaluate', 'POST']
    ]) {
      assert.equal(
        isAllowed(role, path!, method!),
        role !== 'viewer',
        role + ': ' + path + ' ' + method
      )
    }

    assert.equal(canEdit(role), role !== 'viewer')

    if (role === 'viewer') {
      assert.throws(
        () => policy.assertRoute({ role } as AuthUser, 'dashboards/example', 'DELETE'),
        { statusCode: 403 }
      )
    }
  }

  assert.equal(canEdit(undefined), false)
})

test('account and configuration administration remain restricted to administrators', () => {
  for (const role of roles) {
    for (const [path, method] of [
      ['users', 'GET'],
      ['users', 'POST'],
      ['users/example', 'PUT'],
      ['users/example', 'DELETE'],
      ['data-sources', 'POST'],
      ['data-sources/example', 'PUT'],
      ['smtp-accounts', 'GET'],
      ['smtp-accounts', 'POST'],
      ['dashboard-folders', 'POST'],
      ['dashboard-folders/example', 'DELETE']
    ]) {
      assert.equal(isAllowed(role, path!, method!), role === 'admin', role + ': ' + path)
    }

    assert.ok(isAllowed(role, 'data-sources', 'GET'))
    assert.ok(isAllowed(role, 'dashboard-folders', 'GET'))
    assert.ok(isAllowed(role, 'smtp-accounts/options', 'GET'))
    assert.equal(isAllowed(role, 'users/example/permissions', 'GET'), false)
    assert.equal(isAllowed(role, 'users/example/permissions', 'PUT'), false)
  }
})
