import { fakeAlertDelivery } from '../support/fake-alert-delivery'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import pg from 'pg'
import { PostgresDatabase } from '~~/server/platform/database/database'
import { createResourceRepository } from '~~/server/bootstrap/resources'
import { PostgresNotificationRepository } from '~~/server/features/notifications/infrastructure/notification.repository'
import { NotificationService } from '~~/server/features/notifications/application/notification.service'
import { AlertService } from '~~/server/features/alerts/application/alert.service'
import type { DataSourceAccess } from '~~/server/domain/ports'

const connection = process.env.TEST_DATABASE_URL

if (!connection || !new URL(connection).pathname.endsWith('_test')) {
  throw new Error('Use an isolated TEST_DATABASE_URL ending in _test')
}

test('PostgreSQL notifications persist transitions atomically with immediate inbox delivery and bounded replay', async () => {
  const pool = new pg.Pool({ connectionString: connection })
  const database = new PostgresDatabase(connection!)

  try {
    await pool.query('DROP SCHEMA IF EXISTS observe CASCADE')
    await database.ready()
    const store = createResourceRepository(database)
    const source = await store.create('dataSources', {
      name: 'Service metrics',
      url: 'http://influx.example.test',
      queryLanguage: 'flux',
      organization: 'metrics',
      database: 'service',
      username: ''
    })
    let value = 0.7
    const sources: DataSourceAccess = {
      validateSources: async () => {},
      listSources: async () => [
        {
          ...source,
          hasSecret: false
        }
      ],
      query: async () => ({
        columns: ['_value'],
        rows: [{ _value: value }],
        duration: 1,
        truncated: false
      })
    }
    const alerts = new AlertService(
      store,
      sources,
      fakeAlertDelivery([], async () => assert.fail('Email is optional')),
      { now: () => new Date() }
    )
    const notifications = new NotificationService(new PostgresNotificationRepository(database))
    const rule = await alerts.saveAlert({
      name: 'Instance latency',
      dataSourceId: source.id,
      query: 'latency',
      range: '1h',
      enabled: true,
      delivery: { method: 'in-app' },

      operator: 'gt',
      reducer: 'last',
      field: '_value',
      threshold: 0.5,
      interval: 60
    })
    await Promise.allSettled([alerts.evaluateAlert(rule.id), alerts.evaluateAlert(rule.id)])
    await alerts.evaluateAlert(rule.id)
    const initial = await notifications.update()
    assert.equal(initial.items.length, 1)
    assert.equal(initial.events.length, 0, 'Historical events initialize the inbox silently')
    assert.equal(initial.items[0]?.state, 'firing')
    assert.deepEqual(await notifications.snapshot(), {
      items: initial.items,
      cursor: initial.cursor
    })
    assert.equal('unread' in initial, false)
    assert.equal('readAt' in initial.items[0]!, false)
    value = 0.2
    await alerts.evaluateAlert(rule.id)
    const recovery = await notifications.update(initial.cursor)
    assert.equal(recovery.events.length, 1)
    assert.equal(recovery.events[0]?.state, 'recovered')
    assert.equal(recovery.events[0]?.sourceName, 'Service metrics')
    assert.deepEqual((await notifications.snapshot()).items, recovery.items)
    assert.equal((await notifications.update(recovery.cursor)).events.length, 0)
    const previous = await store.get('alertRules', rule.id)
    await assert.rejects(
      store.saveAlertEvaluation(
        rule.id,
        {
          evaluation: {
            state: 'firing',
            value: 999,
            time: new Date().toISOString()
          }
        },
        {
          ...initial.items[0]!,
          occurredAt: 'invalid-date'
        }
      )
    )
    assert.deepEqual(
      (await store.get('alertRules', rule.id)).evaluation,
      previous.evaluation,
      'A failed insert rolls back the evaluation too'
    )
    await alerts.deleteAlert(rule.id)
    assert.equal(
      (await notifications.snapshot()).items.length,
      2,
      'Historical snapshots survive rule deletion'
    )
    await pool.query(
      `INSERT INTO observe.alert_notifications(id,alert_rule_id,occurred_at,payload)
      SELECT gen_random_uuid(),$1,now(),$2::jsonb FROM generate_series(1,105)`,
      [
        rule.id,
        JSON.stringify({
          ...initial.items[0],
          occurredAt: new Date().toISOString()
        })
      ]
    )
    const batch = await notifications.update(recovery.cursor)
    assert.equal(batch.items.length, 50)
    assert.equal(batch.events.length, 100)
    const remainder = await notifications.update(batch.cursor)
    assert.equal(remainder.events.length, 5)
    assert.equal(
      new Set([...batch.events, ...remainder.events].map(item => item.sequence)).size,
      105
    )
    const history = []
    let before: string | undefined
    do {
      const page = await notifications.page(before)
      assert.ok(page.items.length <= 25)
      history.push(...page.items)
      before = page.nextBefore ?? undefined
    } while (before)

    assert.equal(history.length, 107)
    assert.equal(new Set(history.map(item => item.sequence)).size, 107)
    assert.ok(
      history.every(
        (item, index) => !index || BigInt(history[index - 1]!.sequence) > BigInt(item.sequence)
      )
    )
    const restarted = new PostgresDatabase(connection!)

    try {
      assert.deepEqual(
        await new PostgresNotificationRepository(restarted).snapshot(),
        await notifications.snapshot()
      )
    } finally {
      await restarted.close()
    }
  } finally {
    await database.close()
    await pool.end()
  }
})
