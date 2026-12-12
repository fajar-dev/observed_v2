import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import pg from 'pg'
import { eq } from 'drizzle-orm'
import { PostgresDatabase } from '~~/server/platform/database/database'
import { PostgresSchemaMigrator } from '~~/server/platform/database/schema-migrator'
import { migrationFiles } from '~~/server/platform/database/migration-files'
import { createResourceRepository } from '~~/server/bootstrap/resources'
import { PostgresCatalogRepository } from '~~/server/features/catalog/infrastructure/catalog.repository'
import { ActivityCapture } from '~~/server/features/activity/infrastructure/activity-capture'
import type { ActivityMutation } from '~~/server/features/activity/domain/activity-mutations'
import { collectionQuerySchema } from '#shared/domain/collection'
import { dashboardSchema } from '#shared/domain/dashboard'
import { alertRuleSchema } from '#shared/domain/alert-rule'
import {
  dataSources,
  users,
  dashboards,
  dashboardVersions,
  alertRules,
  alertNotifications
} from '~~/server/platform/database/schema'

const connection = process.env.TEST_DATABASE_URL

if (!connection || !new URL(connection).pathname.endsWith('_test')) {
  throw new Error('Use an isolated database ending in _test')
}

const status = (code: number) => (error: unknown) =>
  (error as { statusCode?: number }).statusCode === code

test('soft deletion upgrades retained data, isolates active reads and preserves history through restore and permanent removal', async () => {
  const pool = new pg.Pool({ connectionString: connection })
  const baseline = new PostgresDatabase(
    connection!,
    undefined,
    undefined,
    new PostgresSchemaMigrator(migrationFiles().slice(0, 1))
  )
  const database = new PostgresDatabase(connection!)

  try {
    await pool.query('DROP SCHEMA IF EXISTS observe CASCADE')
    await baseline.ready()
    const sourceId = randomUUID()
    const userId = randomUUID()
    await baseline.transaction(async (db) => {
      await db.insert(users).values({
        id: userId,
        email: 'retained@example.test',
        name: 'Retained user',
        role: 'admin'
      })
      await db.insert(dataSources).values({
        id: sourceId,
        name: 'Retained source',
        url: 'http://influx.example.test',
        query_language: 'flux',
        database_name: 'sensors'
      })
    })
    await database.ready()
    assert.equal((await pool.query('select id from observe.users')).rows[0].id, userId)
    const activity = new ActivityCapture()
    const mutations: ActivityMutation[] = []
    const store = createResourceRepository(database, activity)
    const catalog = new PostgresCatalogRepository(database)
    const query = (lifecycle: 'active' | 'deleted' = 'active') =>
      collectionQuerySchema.parse({ lifecycle })
    const definition = dashboardSchema.parse({
      name: 'Bridge',
      description: '',
      range: '1h',
      refresh: 0,
      panels: [
        {
          id: randomUUID(),
          title: 'Acceleration',
          type: 'line',
          span: 6,
          dataSourceId: sourceId,
          query: 'sensor_values',
          additionalQueries: []
        }
      ],
      revision: 1
    })
    const dashboard = await store.create('dashboards', definition)
    await store.saveDashboard(dashboard.id, {
      ...definition,
      name: 'Bridge updated'
    })
    await assert.rejects(() => store.deletePermanently('dashboards', dashboard.id), status(409))
    await activity.run(mutations, () => store.trash('dashboards', dashboard.id))
    await assert.rejects(() => store.get('dashboards', dashboard.id), status(404))
    await assert.rejects(
      () =>
        store.saveDashboard(dashboard.id, {
          ...definition,
          revision: 2
        }),
      status(404)
    )
    assert.equal((await catalog.page('dashboards', query())).pagination.total, 0)
    assert.equal((await catalog.page('dashboards', query('deleted'))).items[0]!.id, dashboard.id)
    assert.equal(await store.isReferenced('dataSources', sourceId), true)
    assert.equal((await catalog.overview([dashboard.id])).dashboards, 0)
    assert.equal((await catalog.overview([dashboard.id])).recent.length, 0)
    await assert.rejects(
      () => catalog.page('versions', query(), { dashboardId: dashboard.id }),
      status(404)
    )
    await assert.rejects(() => store.trash('dashboards', dashboard.id), status(409))
    await activity.run(mutations, () => store.restore('dashboards', dashboard.id))
    const restored = await store.get('dashboards', dashboard.id)
    assert.equal(restored.name, 'Bridge updated')
    assert.equal(restored.revision, 4)
    assert.equal(
      (await catalog.page('versions', query(), { dashboardId: dashboard.id })).pagination.total,
      1
    )
    await assert.rejects(
      () =>
        store.saveDashboard(dashboard.id, {
          ...definition,
          revision: 2
        }),
      status(409)
    )
    const concurrentTrash = await Promise.allSettled([
      store.trash('dashboards', dashboard.id),
      store.trash('dashboards', dashboard.id)
    ])
    assert.equal(concurrentTrash.filter(result => result.status === 'fulfilled').length, 1)
    assert.equal(concurrentTrash.filter(result => result.status === 'rejected').length, 1)
    await activity.run(mutations, () => store.deletePermanently('dashboards', dashboard.id))
    assert.equal(
      (
        await database.read(db =>
          db
            .select()
            .from(dashboardVersions)
            .where(eq(dashboardVersions.dashboard_id, dashboard.id))
        )
      ).length,
      0
    )
    assert.equal(
      (
        await database.read(db =>
          db.select().from(dashboards).where(eq(dashboards.id, dashboard.id))
        )
      ).length,
      0
    )

    assert.equal(await store.isReferenced('dataSources', sourceId), false)
    const input = alertRuleSchema.parse({
      name: 'Acceleration',
      dataSourceId: sourceId,
      query: 'sensor_values',
      field: 'value',
      range: '5m',
      operator: 'gt',
      reducer: 'last',
      interval: 30,
      threshold: 2,
      enabled: true,
      delivery: { method: 'in-app' }
    })
    const rule = await store.create('alertRules', input)
    await store.update('alertRules', rule.id, {
      evaluation: {
        state: 'firing',
        value: 3,
        time: new Date().toISOString()
      },
      notificationFiring: true
    })
    await database.read(db =>
      db.insert(alertNotifications).values({
        id: randomUUID(),
        alert_rule_id: rule.id,
        occurred_at: new Date(),
        payload: {
          alertRuleId: rule.id,
          alertName: input.name,
          sourceName: 'Retained source',
          state: 'firing',
          value: 3,
          threshold: 2,
          operator: 'gt',
          occurredAt: new Date().toISOString()
        }
      })
    )
    await assert.rejects(() => store.deletePermanently('alertRules', rule.id), status(409))
    await store.trash('alertRules', rule.id)
    assert.equal(await store.isReferenced('dataSources', sourceId), true)
    assert.equal((await store.dueAlerts(new Date(Date.now() + 86400000))).length, 0)
    assert.equal((await catalog.overview()).firingRules, 0)
    await assert.rejects(() => store.update('alertRules', rule.id, { enabled: true }), status(404))
    await assert.rejects(() => store.saveAlertEvaluation(rule.id, { enabled: true }), status(404))
    assert.equal((await catalog.page('alertRules', query('deleted'))).pagination.total, 1)
    await store.restore('alertRules', rule.id)
    const restoredRule = await store.get('alertRules', rule.id)
    assert.equal(restoredRule.enabled, false)
    assert.equal(restoredRule.evaluation, undefined)
    assert.equal(restoredRule.notificationFiring, undefined)
    assert.equal(restoredRule.query, input.query)
    await store.trash('alertRules', rule.id)
    await store.deletePermanently('alertRules', rule.id)
    assert.equal((await database.read(db => db.select().from(alertRules))).length, 0)
    assert.equal((await database.read(db => db.select().from(alertNotifications))).length, 1)
    assert.deepEqual(
      mutations.map(item => item.action),
      ['delete', 'restore', 'deletePermanently']
    )
    assert.ok(
      mutations[0]!.changes.some(change => change.field === 'deletedAt' && change.after !== null)
    )
    assert.equal((await database.read(db => db.select().from(dataSources))).length, 1)
  } finally {
    await baseline.close()
    await database.close()
    await pool.end()
  }
})
