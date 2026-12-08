import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import pg from 'pg'
import { PostgresDatabase } from '~~/server/platform/database/database'
import { PostgresActivityRepository } from '~~/server/features/activity/infrastructure/activity.repository'
import { ActivityService } from '~~/server/features/activity/application/activity.service'
import { activityQuerySchema } from '~~/shared/domain/activity'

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
        resourceId: randomUUID(),
        method: 'PUT',
        route: '/api/dashboards/:id',
        status: i % 3 ? 200 : 403
      })
    }

    const page = (input: Record<string, unknown> = {}) =>
      service.page(activityQuerySchema.parse(input))
    const first = await page()
    const second = await page({ page: '2' })
    assert.equal(first.pagination.total, 31)
    assert.equal(first.items.length, 10)
    assert.equal(second.items.length, 10)
    const third = await page({ page: '3' })
    const fourth = await page({ page: '4' })
    assert.equal(third.items.length, 10)
    assert.equal(fourth.items.length, 1)
    assert.equal(first.pagination.totalPages, 4)
    assert.equal(
      new Set(
        [...first.items, ...second.items, ...third.items, ...fourth.items].map(item => item.id)
      ).size,
      31
    )
    assert.ok(first.items[0]!.occurredAt > first.items[1]!.occurredAt)
    assert.equal((await page({ q: '100%_literal' })).pagination.total, 30)
    assert.equal((await page({ q: '%notwildcard' })).pagination.total, 0)
    assert.equal((await page({ actorId: actor.id })).pagination.total, 30)
    assert.ok((await page({ outcome: 'failure' })).items.every(item => item.status === 403))
    assert.ok((await page({ area: 'dashboard' })).items.every(item => item.area === 'dashboard'))
    assert.equal(
      (
        await page({
          from: '2026-12-08T00:00:02Z',
          to: '2026-12-08T00:00:03Z'
        })
      ).pagination.total,
      2
    )
    const restarted = new PostgresDatabase(connection)

    try {
      const retained = await new PostgresActivityRepository(restarted).page(
        activityQuerySchema.parse({ actorId: actor.id })
      )
      assert.equal(retained.items[0]!.actor!.name, actor.name)
      assert.ok(!('actorId' in retained.items[0]!))
      assert.equal(retained.pagination.total, 30)
    } finally {
      await restarted.close()
    }
  } finally {
    await database.close()
    await pool.end()
  }
})
