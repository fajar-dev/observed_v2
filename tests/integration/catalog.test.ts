import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import pg from 'pg'
import { eq } from 'drizzle-orm'
import { PostgresDatabase } from '~~/server/platform/database/database'
import { PostgresCatalogRepository } from '~~/server/features/catalog/infrastructure/catalog.repository'
import { collectionQuerySchema } from '~~/shared/domain/collection'
import {
  dashboards,
  dashboardFolders,
  dataSources,
  alertRules,
  alertHooks,
  users,
  authSessions,
  dashboardVersions
} from '~~/server/platform/database/schema'

const connection = process.env.TEST_DATABASE_URL

if (!connection || !new URL(connection).pathname.endsWith('_test')) {
  throw new Error('Use an isolated database ending in _test')
}

const query = (input: Record<string, unknown> = {}) => collectionQuerySchema.parse(input)

test('SQL collections search and page complete results, project summaries, scope sessions and never expose secrets', async () => {
  const pool = new pg.Pool({ connectionString: connection })
  const database = new PostgresDatabase(connection!)

  try {
    await pool.query('DROP SCHEMA IF EXISTS observe CASCADE')
    await database.ready()
    const repository = new PostgresCatalogRepository(database)
    const sourceId = randomUUID()
    const userId = randomUUID()
    const otherUserId = randomUUID()
    const dashboardId = randomUUID()
    const sessionId = randomUUID()
    const otherSessionId = randomUUID()
    await database.transaction(async (db) => {
      await db.insert(dataSources).values({
        id: sourceId,
        name: 'Structural sensors',
        url: 'http://influx.example.test',
        query_language: 'flux',
        organization: 'test',
        database_name: 'sensors',
        credential_ciphertext: 'MUST_NOT_LEAVE_DATABASE'
      })
      await db.insert(users).values([
        {
          id: userId,
          name: 'Engineer',
          email: 'engineer@example.test',
          role: 'editor',
          password_hash: 'HASH_MUST_NOT_LEAVE_DATABASE'
        },
        {
          id: otherUserId,
          name: 'Other',
          email: 'other@example.test',
          role: 'viewer'
        }
      ])
      await db.insert(authSessions).values([
        {
          id: sessionId,
          user_id: userId,
          user_agent: 'Owned browser'
        },
        {
          id: otherSessionId,
          user_id: otherUserId,
          user_agent: 'Other browser'
        }
      ])
      await db.insert(dashboardFolders).values({
        id: randomUUID(),
        name: 'Bridge'
      })
      await db.insert(dashboards).values(
        Array.from({ length: 57 }, (_, i) => ({
          id: i === 0 ? dashboardId : randomUUID(),
          name: `Sensor ${String(i).padStart(3, '0')}`,
          description: i === 56 ? 'Needle 100%_literal' : 'SHMS',
          folder_name: i % 2 ? 'Bridge' : null,
          definition: {
            panels: [
              {
                query: 'PRIVATE_QUERY',
                options: {}
              }
            ],
            variables: [],
            importMetadata: { sourceDocument: 'HEAVY_IMPORT' }
          }
        }))
      )
      await db.insert(alertRules).values([
        {
          id: randomUUID(),
          name: 'Paused strain',
          data_source_id: sourceId,
          enabled: false,
          evaluation_interval: 60,
          configuration: {
            query: 'PRIVATE_QUERY',
            range: '5m',
            field: '_value',
            delivery: { method: 'in-app' },
            threshold: 100,
            operator: 'gt',
            reducer: 'last'
          },
          runtime: {
            evaluation: {
              state: 'firing',
              value: 180,
              time: new Date().toISOString()
            },
            evaluationHistory: [{ state: 'firing' }],
            notifiedTargets: ['PRIVATE_RECEIPT']
          }
        },
        {
          id: randomUUID(),
          name: 'Enabled strain',
          data_source_id: sourceId,
          enabled: true,
          evaluation_interval: 60,
          configuration: {
            query: 'PRIVATE_QUERY',
            delivery: { method: 'in-app' },
            threshold: 100,
            operator: 'gt',
            reducer: 'last'
          }
        }
      ])
      await db.insert(alertHooks).values({
        id: randomUUID(),
        name: 'Telegram',
        type: 'telegram',
        credential_ciphertext: 'MUST_NOT_LEAVE_DATABASE',
        configuration: {
          chatIds: ['123'],
          botToken: 'OLD_BAD_SECRET'
        }
      })
      await db.insert(dashboardVersions).values({
        id: randomUUID(),
        dashboard_id: dashboardId,
        snapshot: {
          name: 'Earlier dashboard',
          revision: 1,
          panels: [{ query: 'PRIVATE_QUERY' }]
        }
      })
    })
    const first = await repository.page(
      'dashboards',
      query({
        sort: 'name',
        order: 'asc',
        limit: '10'
      })
    )
    const second = await repository.page(
      'dashboards',
      query({
        sort: 'name',
        order: 'asc',
        limit: '10',
        page: '2'
      })
    )
    assert.equal(first.pagination.total, 57)
    assert.equal(first.pagination.totalPages, 6)
    assert.equal(first.items[0]!.name, 'Sensor 000')
    assert.equal(second.items[0]!.name, 'Sensor 010')
    assert.ok(!('panelCount' in first.items[0]!))
    assert.ok(
      !JSON.stringify(first).includes('PRIVATE_QUERY')
      && !JSON.stringify(first).includes('HEAVY_IMPORT')
    )
    assert.equal((await repository.page('dashboards', query({ q: 'needle' }))).pagination.total, 1)
    assert.equal(
      (await repository.page('dashboards', query({ q: '100%_literal' }))).pagination.total,
      1
    )
    assert.equal((await repository.page('dashboards', query({ q: '%' }))).pagination.total, 1)
    assert.equal(
      (await repository.page('dashboards', query({ folder: 'Bridge' }))).pagination.total,
      28
    )
    assert.equal((await repository.page('dashboards', query({ folder: '' }))).pagination.total, 29)
    assert.equal((await repository.page('dashboards', query({ q: 'absent' }))).pagination.total, 0)
    assert.equal((await repository.page('dashboards', query({ page: '99' }))).items.length, 0)
    const alerts = await repository.page('alertRules', query({ state: 'paused' }))
    assert.equal(alerts.items.length, 1)
    assert.deepEqual(alerts.items[0]!.dataSource, {
      id: sourceId,
      name: 'Structural sensors'
    })

    for (const field of [
      'dataSourceId',
      'query',
      'variables',
      'range',
      'evaluationHistory',
      'notifiedTargets'
    ]) {
      assert.ok(!(field in alerts.items[0]!))
    }

    const sessions = await repository.page('sessions', query(), {
      userId,
      sessionId
    })
    assert.deepEqual(
      sessions.items.map(item => item.id),
      [sessionId]
    )
    assert.equal(sessions.items[0]!.current, true)
    const userPage = await repository.page('users', query({ role: 'editor' }))
    assert.equal(userPage.pagination.total, 1)
    assert.equal(userPage.items[0]!.hasPassword, true)

    for (const catalog of ['dataSources', 'alertHooks', 'users'] as const) {
      const body = JSON.stringify(await repository.page(catalog, query()))
      assert.ok(!body.includes('MUST_NOT_LEAVE_DATABASE') && !body.includes('OLD_BAD_SECRET'))
      assert.ok(!body.includes('ciphertext') && !body.includes('passwordHash'))
    }

    const versions = await repository.page('versions', query(), { dashboardId })
    assert.equal(versions.items[0]!.name, 'Earlier dashboard')
    assert.ok(!('snapshot' in versions.items[0]!) && !('dashboardId' in versions.items[0]!))
    await assert.rejects(
      repository.page('versions', query(), { dashboardId: randomUUID() }),
      (error: unknown) => (error as { statusCode: number }).statusCode === 404
    )
    await database.read(db =>
      db
        .update(dashboards)
        .set({
          created_at: new Date('2099-01-01T00:00:00Z'),
          updated_at: new Date('2000-01-01T00:00:00Z')
        })
        .where(eq(dashboards.id, dashboardId))
    )
    const overview = await repository.overview()
    assert.equal(
      overview.recent[0]!.id,
      dashboardId,
      'Fallback follows creation time, not last edit'
    )
    assert.deepEqual(
      {
        dashboards: overview.dashboards,
        activeRules: overview.activeRules,
        alertHooks: overview.alertHooks,
        dataSources: overview.dataSources
      },
      {
        dashboards: 57,
        activeRules: 1,
        alertHooks: 1,
        dataSources: 1
      }
    )
    assert.equal(
      overview.firingRules,
      0,
      'Paused firing rules do not count as active firing alerts'
    )
    await database.read(db =>
      db
        .update(alertRules)
        .set({ runtime: { evaluation: { state: 'firing' } } })
        .where(eq(alertRules.enabled, true))
    )
    assert.equal((await repository.overview()).firingRules, 1)
    assert.equal(overview.recent.length, 4)
    const visited = await repository.overview([
      dashboardId,
      overview.recent.find(item => item.id !== dashboardId)!.id
    ])
    assert.deepEqual(
      visited.recent.slice(0, 2).map(item => item.id),
      [dashboardId, overview.recent.find(item => item.id !== dashboardId)!.id]
    )
    assert.equal(visited.recent.length, 4)
    assert.equal(new Set(visited.recent.map(item => item.id)).size, 4)
    const oneVisit = await repository.overview([overview.recent[3]!.id])
    assert.deepEqual(
      oneVisit.recent.map(item => item.id),
      [overview.recent[3]!.id, ...overview.recent.slice(0, 3).map(item => item.id)]
    )
    const deletedHistory = await repository.overview([randomUUID()])
    assert.deepEqual(deletedHistory.recent, overview.recent)
    assert.ok(!JSON.stringify(overview).includes('PRIVATE_QUERY'))
    await database.read(db =>
      db.insert(dataSources).values(
        Array.from({ length: 125 }, (_, index) => ({
          id: randomUUID(),
          name: `Option ${index}`,
          url: 'http://influx.example.test',
          query_language: 'flux' as const,
          organization: 'test',
          database_name: 'sensors'
        }))
      )
    )
    const sourceOptions = await repository.options('dataSources')
    assert.equal(sourceOptions.length, 126)
    assert.deepEqual(Object.keys(sourceOptions[0]!).sort(), ['id', 'name', 'queryLanguage'])
    const options = await repository.options('hookOptions')
    assert.equal(options[0]!.recipientCount, 1)
    assert.deepEqual(Object.keys(options[0]!).sort(), ['id', 'name', 'recipientCount', 'type'])
    assert.ok(!('chatIds' in options[0]!))
  } finally {
    await database.close()
    await pool.end()
  }
})
