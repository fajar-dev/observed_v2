import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import pg from 'pg'
import { PostgresDatabase } from '~~/server/platform/database/database'
import { createResourceRepository } from '~~/server/bootstrap/resources'
import { PostgresPermissionRepository } from '~~/server/features/permissions/infrastructure/permission.repository'
import { PostgresNotificationRepository } from '~~/server/features/notifications/infrastructure/notification.repository'
import {
  defaultPermissions,
  canAccessResource,
  canDeleteResource
} from '#shared/domain/permissions'

const connection = process.env.TEST_DATABASE_URL

if (!connection || !new URL(connection).pathname.endsWith('_test')) {
  throw new Error('Use an isolated TEST_DATABASE_URL ending in _test')
}

test('PostgreSQL permissions derive notifications from alert grants and enforce resource scopes, reads and revocation', async () => {
  const pool = new pg.Pool({ connectionString: connection })
  const database = new PostgresDatabase(connection!)

  try {
    await pool.query('DROP SCHEMA IF EXISTS observe CASCADE')
    await database.ready()
    const adminId = randomUUID()
    const editorId = randomUUID()
    const viewerId = randomUUID()

    for (const [id, role] of [
      [adminId, 'admin'],
      [editorId, 'editor'],
      [viewerId, 'viewer']
    ]) {
      await pool.query(
        'INSERT INTO observe.users(id,email,name,role,enabled) VALUES($1,$2,$3,$3,true)',
        [id, id + '@example.test', role]
      )
    }

    const permissions = new PostgresPermissionRepository(database)
    assert.deepEqual((await permissions.get(editorId)).permissions, defaultPermissions())
    assert.equal((await permissions.get(adminId)).permissions.dashboards.scope, 'all')
    const records = createResourceRepository(database)
    const source = await records.create('dataSources', {
      name: 'Service metrics',
      url: 'http://influx.test',
      queryLanguage: 'flux',
      organization: 'metrics',
      database: 'service',
      username: ''
    })
    const dashboard = await records.create('dashboards', {
      name: 'Service',
      range: '1h',
      refresh: 0,
      description: '',
      panels: []
    })
    const rule = await records.create('alertRules', {
      name: 'Latency',
      dataSourceId: source.id,
      query: 'latency',
      range: '1h',
      interval: 60,
      enabled: true,
      smtpAccountId: null,
      emailRecipients: [],
      operator: 'gt',
      reducer: 'last',
      field: '_value',
      threshold: 0.5
    })
    const otherRule = await records.create('alertRules', {
      ...rule,
      name: 'Private latency'
    })
    // Creation and creator permissions commit together, including All View overrides.
    const ownDashboard = await records.create(
      'dashboards',
      {
        name: 'Editor service',
        range: '1h',
        refresh: 0,
        description: '',
        panels: []
      },
      editorId
    )
    assert.equal(ownDashboard.createdBy, editorId)
    assert.equal((await records.get('dashboards', ownDashboard.id)).createdBy, editorId)
    let creator = {
      id: editorId,
      role: 'editor' as const,
      permissions: (await permissions.get(editorId)).permissions
    }
    assert.ok(canAccessResource(creator, 'dashboards', ownDashboard.id, 'edit'))
    assert.equal(canAccessResource(creator, 'dashboards', dashboard.id), false)
    assert.ok(canDeleteResource(creator, 'dashboards', ownDashboard))
    const allView = defaultPermissions()
    allView.dashboards = {
      scope: 'all',
      access: 'view',
      grants: []
    }
    await permissions.save(editorId, allView)
    const secondOwn = await records.create(
      'dashboards',
      {
        name: 'Second editor service',
        range: '1h',
        refresh: 0,
        description: '',
        panels: []
      },
      editorId
    )
    creator = {
      ...creator,
      permissions: (await permissions.get(editorId)).permissions
    }
    assert.ok(canAccessResource(creator, 'dashboards', secondOwn.id, 'edit'))
    assert.equal(canAccessResource(creator, 'dashboards', ownDashboard.id, 'edit'), false)
    await permissions.save(editorId, creator.permissions)
    assert.ok(
      canAccessResource(
        {
          ...creator,
          permissions: (await permissions.get(editorId)).permissions
        },
        'dashboards',
        secondOwn.id,
        'edit'
      ),
      'Saving All View preserves individual Edit overrides'
    )
    await permissions.save(editorId, defaultPermissions())
    assert.equal(
      canDeleteResource(
        {
          ...creator,
          permissions: (await permissions.get(editorId)).permissions
        },
        'dashboards',
        secondOwn
      ),
      false
    )
    await assert.rejects(
      records.create(
        'dashboards',
        {
          name: 'Forbidden viewer resource',
          range: '1h',
          refresh: 0,
          description: '',
          panels: []
        },
        viewerId
      ),
      /Only administrators and editors/
    )
    assert.equal(
      (await records.list('dashboards')).some(item => item.name === 'Forbidden viewer resource'),
      false
    )
    const policy = defaultPermissions()
    policy.dashboards = {
      scope: 'selected',
      access: 'view',
      grants: [
        {
          id: dashboard.id,
          access: 'edit'
        }
      ]
    }
    policy.alerts = {
      scope: 'selected',
      access: 'view',
      grants: [
        {
          id: rule.id,
          access: 'view'
        }
      ]
    }
    const sessionId = randomUUID()
    await pool.query(
      'INSERT INTO observe.auth_sessions(id,user_id,expires_at,user_agent) VALUES($1,$2,now()+interval \'1 day\',\'test\')',
      [sessionId, editorId]
    )
    await permissions.save(editorId, policy)
    assert.ok(
      (await pool.query('SELECT revoked_at FROM observe.auth_sessions WHERE id=$1', [sessionId]))
        .rows[0].revoked_at
    )
    assert.deepEqual((await permissions.get(editorId)).permissions, policy)
    const secondSession = randomUUID()
    await pool.query(
      'INSERT INTO observe.auth_sessions(id,user_id,expires_at,user_agent) VALUES($1,$2,now()+interval \'1 day\',\'test\')',
      [secondSession, editorId]
    )
    await assert.rejects(
      permissions.save(editorId, {
        ...policy,
        dashboards: {
          ...policy.dashboards,
          grants: [
            {
              id: randomUUID(),
              access: 'view'
            }
          ]
        }
      })
    )
    assert.deepEqual(
      (await permissions.get(editorId)).permissions,
      policy,
      'A failed grant update must preserve the previous policy'
    )
    assert.equal(
      (
        await pool.query('SELECT revoked_at FROM observe.auth_sessions WHERE id=$1', [
          secondSession
        ])
      ).rows[0].revoked_at,
      null
    )
    await permissions.save(viewerId, policy)
    assert.equal(
      canAccessResource(
        {
          role: 'viewer',
          permissions: (await permissions.get(viewerId)).permissions
        },
        'dashboards',
        dashboard.id,
        'edit'
      ),
      false
    )
    await assert.rejects(
      permissions.save(adminId, policy),
      /Administrators always have full access/
    )
    const eventIds = [randomUUID(), randomUUID()]

    for (const [index, ruleId] of [rule.id, otherRule.id].entries()) {
      const payload = {
        alertRuleId: ruleId,
        alertName: index ? 'Private latency' : 'Latency',
        sourceName: source.name,
        state: 'firing',
        value: 0.7,
        threshold: 0.5,
        operator: 'gt',
        occurredAt: new Date().toISOString()
      }
      await pool.query(
        'INSERT INTO observe.alert_notifications(id,alert_rule_id,occurred_at,payload) VALUES($1,$2,now(),$3)',
        [eventIds[index], ruleId, JSON.stringify(payload)]
      )
    }

    const inbox = new PostgresNotificationRepository(database)
    assert.equal((await inbox.snapshot(editorId)).unread, 1)
    assert.equal((await inbox.snapshot(adminId)).unread, 2)
    assert.equal((await inbox.after(editorId, '0', '999')).length, 1)
    await assert.rejects(inbox.markRead(editorId, { id: eventIds[1]! }), /Notification not found/)
    await inbox.markRead(editorId, { through: '999' })
    assert.equal((await inbox.snapshot(editorId)).unread, 0)
    assert.equal((await inbox.snapshot(viewerId)).unread, 1)
    await permissions.save(editorId, defaultPermissions())
    assert.equal((await inbox.snapshot(editorId)).items.length, 0)
    await records.delete('dashboards', dashboard.id)
    await records.delete('alertRules', rule.id)
    assert.equal((await permissions.get(viewerId)).permissions.dashboards.grants.length, 0)
    assert.equal((await permissions.get(viewerId)).permissions.alerts.grants.length, 0)
  } finally {
    await database.close()
    await pool.end()
  }
})
