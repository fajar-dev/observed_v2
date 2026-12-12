import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import pg from 'pg'
import { PostgresDatabase } from '~~/server/platform/database/database'
import { PostgresActivityRepository } from '~~/server/features/activity/infrastructure/activity.repository'
import { ActivityService } from '~~/server/features/activity/application/activity.service'
import { activityQuerySchema } from '~~/shared/domain/activity'
import { activityLogs } from '~~/server/platform/database/schema'
import { PostgresResourceStore } from '~~/server/platform/database/repositories/resource-store'
import { ActivityCapture } from '~~/server/features/activity/infrastructure/activity-capture'
import type { ActivityMutation } from '~~/server/features/activity/domain/activity-mutations'

const connection = process.env.TEST_DATABASE_URL

if (!connection || !new URL(connection).pathname.endsWith('_test')) {
  throw new Error('Use an isolated database ending in _test')
}

test('activity migration and history retain snapshots with SQL search, filters, date bounds and complete pagination', async () => {
  const pool = new pg.Pool({ connectionString: connection })
  const database = new PostgresDatabase(connection)

  try {
    await pool.query('DROP SCHEMA IF EXISTS observe CASCADE')
    await database.ready()
    const repository = new PostgresActivityRepository(database)
    let time = 0
    const service = new ActivityService(
      repository,
      () => new Date(Date.UTC(2026, 11, 8, 0, 0, time++))
    )
    const actor = {
      id: randomUUID(),
      name: 'Engineer 100%_literal',
      email: 'engineer@example.test',
      role: 'editor' as const
    }

    for (let i = 0; i < 31; i++) {
      await service.record({
        actor: i === 30 ? null : actor,
        area: i % 2 ? 'dashboard' : 'account',
        action: 'update',
        changes: [
          {
            field: 'name',
            before: 'Old',
            after: 'New',
            redacted: false
          }
        ],
        resourceId: randomUUID(),
        method: 'PUT',
        route: '/api/dashboards/:id',
        status: i % 3 ? 200 : 403
      })
    }

    const page = (input: Record<string, unknown> = {}) =>
      service.page(activityQuerySchema.parse(input))
    await database.read(db =>
      db.insert(activityLogs).values({
        id: randomUUID(),
        occurred_at: new Date(),
        area: 'account',
        action: 'query',
        method: 'POST',
        route: '/api/queries',
        status: 200,
        outcome: 'success'
      })
    )
    const first = await page()
    const second = await page({ page: '2' })
    assert.equal(first.pagination.total, 20)
    assert.equal(first.items.length, 10)
    assert.equal(first.items[0]!.changes[0]!.after, 'New')
    assert.ok(first.items.every(item => item.action === 'update'))
    assert.equal(second.items.length, 10)
    const third = await page({ page: '3' })
    const fourth = await page({ page: '4' })
    assert.equal(third.items.length, 0)
    assert.equal(fourth.items.length, 0)
    assert.equal(first.pagination.totalPages, 2)
    assert.equal(
      new Set(
        [...first.items, ...second.items, ...third.items, ...fourth.items].map(item => item.id)
      ).size,
      20
    )
    assert.ok(first.items[0]!.occurredAt > first.items[1]!.occurredAt)
    assert.equal((await page({ q: '100%_literal' })).pagination.total, 20)
    assert.equal((await page({ q: '%notwildcard' })).pagination.total, 0)
    assert.equal((await page({ actorId: actor.id })).pagination.total, 20)
    assert.ok((await page({ outcome: 'failure' })).items.every(item => item.status === 403))
    assert.ok((await page({ area: 'dashboard' })).items.every(item => item.area === 'dashboard'))
    assert.equal(
      (
        await page({
          from: '2026-12-08T00:00:02Z',
          to: '2026-12-08T00:00:03Z'
        })
      ).pagination.total,
      1
    )
    await service.record({
      actor: null,
      area: 'authentication',
      action: 'signIn',
      changes: [],
      resourceId: null,
      method: 'POST',
      route: '/api/auth/sign-in',
      status: 401
    })
    const failures = await page({ outcome: 'failure' })
    assert.equal(failures.pagination.total, 1)
    assert.equal(failures.items[0]!.action, 'signIn')
    const capture = new ActivityCapture()
    const mutations: ActivityMutation[] = []
    const resources = new PostgresResourceStore(database, capture)
    await capture.run(mutations, async () => {
      const folder = await resources.create('dashboardFolders', { name: 'Original folder' })
      await resources.update('dashboardFolders', folder.id, { name: 'Renamed folder' })
      await resources.update('dashboardFolders', folder.id, { name: 'Renamed folder' })
      await resources.delete('dashboardFolders', folder.id)
    })
    assert.deepEqual(
      mutations.map(item => item.action),
      ['create', 'update', 'delete']
    )
    assert.deepEqual(mutations[1]!.changes, [
      {
        field: 'name',
        before: 'Original folder',
        after: 'Renamed folder',
        redacted: false
      }
    ])
    await service.record({
      actor: {
        type: 'external',
        name: 'External System'
      },
      area: 'dashboard',
      action: 'update',
      changes: [],
      resourceId: randomUUID(),
      method: 'PUT',
      route: '/api/dashboards/:id',
      status: 200
    })
    const external = await repository.page(activityQuerySchema.parse({ q: 'External System' }))
    assert.equal(external.pagination.total, 1)
    assert.deepEqual(external.items[0]!.actor, {
      type: 'external',
      name: 'External System'
    })

    const restarted = new PostgresDatabase(connection)

    try {
      const retained = await new PostgresActivityRepository(restarted).page(
        activityQuerySchema.parse({ actorId: actor.id })
      )
      assert.equal(retained.items[0]!.actor!.name, actor.name)
      assert.ok(!('actorId' in retained.items[0]!))
      assert.equal(retained.pagination.total, 20)
    } finally {
      await restarted.close()
    }
  } finally {
    await database.close()
    await pool.end()
  }
})

test('activity baseline defaults omitted changes and preserves history across restart', async () => {
  const pool = new pg.Pool({ connectionString: connection })
  const previous = new PostgresDatabase(connection!)
  const upgraded = new PostgresDatabase(connection!)
  const eventId = randomUUID()

  try {
    await pool.query('DROP SCHEMA IF EXISTS observe CASCADE')
    await previous.ready()
    await pool.query(
      'INSERT INTO observe.activity_logs(id,occurred_at,area,action,method,route,status,outcome) VALUES($1,now(),\'authentication\',\'signIn\',\'POST\',\'/api/auth/sign-in\',401,\'failure\')',
      [eventId]
    )
    await upgraded.ready()
    const records = await new PostgresActivityRepository(upgraded).page(
      activityQuerySchema.parse({})
    )
    assert.equal(records.items[0]!.id, eventId)
    assert.deepEqual(records.items[0]!.changes, [])
    assert.equal(records.items[0]!.status, 401)
    assert.equal(
      (await pool.query('SELECT count(*)::int AS total FROM observe.activity_logs')).rows[0].total,
      1
    )
  } finally {
    await previous.close()
    await upgraded.close()
    await pool.end()
  }
})
