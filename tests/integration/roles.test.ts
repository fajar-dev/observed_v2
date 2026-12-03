import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import pg from 'pg'
import { PostgresDatabase } from '~~/server/platform/database/database'
import { createResourceRepository } from '~~/server/bootstrap/resources'
import { createAuthenticationRepository } from '~~/server/bootstrap/authentication'
import { AuthService } from '~~/server/features/auth/application/auth.service'
import { ScryptPasswordHasher } from '~~/server/features/auth/infrastructure/scrypt-password-hasher'
import { JwtAccessTokens } from '~~/server/features/auth/infrastructure/jwt-access-tokens'
import { HttpAccessPolicy } from '~~/server/http/access-policy'
import { PostgresNotificationRepository } from '~~/server/features/notifications/infrastructure/notification.repository'

const connection = process.env.TEST_DATABASE_URL

if (!connection || !new URL(connection).pathname.endsWith('_test')) {
  throw new Error('Use an isolated TEST_DATABASE_URL ending in _test')
}

test('role-only access shares content and notifications while role changes revoke old sessions', async () => {
  const pool = new pg.Pool({ connectionString: connection })
  const database = new PostgresDatabase(connection!)
  const auth = new AuthService(
    createAuthenticationRepository(database),
    new ScryptPasswordHasher(),
    new JwtAccessTokens(randomBytes(32).toString('base64'))
  )
  const policy = new HttpAccessPolicy()

  try {
    await pool.query('DROP SCHEMA IF EXISTS observe CASCADE')
    const admin = await auth.setup(
      {
        name: 'Administrator',
        email: 'admin@example.test',
        password: 'isolated-test-password'
      },
      'setup',
      'Test browser'
    )
    const inputs = [
      {
        name: 'Editor',
        email: 'editor@example.test',
        password: 'isolated-test-password',
        role: 'editor' as const,
        enabled: true
      },
      {
        name: 'Viewer',
        email: 'viewer@example.test',
        password: 'isolated-test-password',
        role: 'viewer' as const,
        enabled: true
      }
    ]
    const users = await Promise.all(inputs.map(input => auth.saveUser(input, admin.user.id)))
    const sessions = await Promise.all(
      users.map(user => auth.createSession(user.id, 'Test browser'))
    )
    const repository = createResourceRepository(database)
    const dashboard = await repository.create('dashboards', {
      name: 'Shared dashboard',
      description: '',
      folder: '',
      range: '1h',
      refresh: 0,
      revision: 1,
      panels: []
    })
    const eventId = randomUUID()
    await pool.query(
      'INSERT INTO observe.alert_notifications(id,alert_rule_id,occurred_at,payload) VALUES($1,$2,now(),$3)',
      [
        eventId,
        randomUUID(),
        {
          alertName: 'Shared event',
          state: 'firing'
        }
      ]
    )
    const notifications = new PostgresNotificationRepository(database)

    for (const session of [admin, ...sessions]) {
      const principal = await auth.authenticate(session.accessToken)
      assert.equal('permissions' in principal.user, false)

      for (const path of [
        'dashboards',
        'dashboards/' + dashboard.id,
        'alert-rules',
        'notifications',
        'notifications/stream'
      ]) {
        policy.assertRoute(principal.user, path, 'GET')
      }

      assert.equal((await repository.list('dashboards'))[0]!.id, dashboard.id)
      assert.equal((await notifications.snapshot()).items[0]!.id, eventId)
      assert.equal('createdBy' in (await repository.get('dashboards', dashboard.id)), false)
    }

    policy.assertRoute(sessions[0]!.user, 'dashboards/' + dashboard.id, 'PUT')
    await repository.saveDashboard(dashboard.id, {
      ...dashboard,
      name: 'Edited by another user'
    })
    policy.assertRoute(sessions[0]!.user, 'dashboards/' + dashboard.id, 'DELETE')
    assert.throws(
      () => policy.assertRoute(sessions[1]!.user, 'dashboards/' + dashboard.id, 'DELETE'),
      { statusCode: 403 }
    )
    await auth.saveUser(
      {
        ...inputs[0]!,
        role: 'viewer',
        password: undefined
      },
      admin.user.id,
      users[0]!.id
    )
    await assert.rejects(auth.authenticate(sessions[0]!.accessToken), { statusCode: 401 })
    const changed = await auth.createSession(users[0]!.id, 'New session')
    assert.equal(changed.user.role, 'viewer')
    policy.assertRoute(changed.user, 'dashboards/' + dashboard.id, 'GET')
    assert.throws(() => policy.assertRoute(changed.user, 'dashboards/' + dashboard.id, 'PUT'), {
      statusCode: 403
    })
    await auth.saveUser(
      {
        ...inputs[1]!,
        enabled: false,
        password: undefined
      },
      admin.user.id,
      users[1]!.id
    )
    await assert.rejects(auth.authenticate(sessions[1]!.accessToken), { statusCode: 401 })
    await assert.rejects(
      auth.saveUser(
        {
          name: admin.user.name,
          email: admin.user.email,
          role: 'viewer',
          enabled: true
        },
        admin.user.id,
        admin.user.id
      ),
      { statusCode: 409 }
    )
  } finally {
    await database.close()
    await pool.end()
  }
})
