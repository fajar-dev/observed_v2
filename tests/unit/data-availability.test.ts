import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { latestReading, durationLabel } from '#shared/utils/data-availability'
import { alertRuleSchema, alertPreviewSchema } from '#shared/domain/alert-rule'
import {
  alertQuery,
  evaluateAlertCondition
} from '~~/server/features/alerts/application/evaluate-data-availability'
import { formatAlertNotification } from '~~/server/features/alerts/application/format-alert-notification'
import { notificationCondition } from '#shared/utils/alert-condition'
import type { QueryResponse } from '#shared/domain/query'

const now = Date.parse('2026-11-30T08:00:00Z')
const time = new Date(now).toISOString()
const result = (age: number | null, value: number | null = 10): QueryResponse => ({
  rows:
    age === null
      ? []
      : [
          {
            _time: new Date(now - age * 1000).toISOString(),
            _value: value
          }
        ],
  columns: ['_time', '_value'],
  duration: 1,
  truncated: false,
  timeRange: {
    from: new Date(now - 600000).toISOString(),
    to: time
  }
})
const rule = alertRuleSchema.parse({
  name: 'Metric unavailable',
  dataSourceId: randomUUID(),
  query:
    'from(bucket: v.defaultBucket) |> range(start: v.timeRangeStart, stop: v.timeRangeStop) |> last()',
  range: '15m',
  enabled: true,
  operator: 'gt',
  reducer: 'last',
  threshold: 80,
  interval: 60,
  condition: 'no_data',
  noDataFor: 300
})

test('availability reads the latest valid sample, supports zero/custom columns and ignores null placeholders', () => {
  const unsorted = result(200)
  unsorted.rows.push(...result(20, 0).rows, ...result(0, null).rows)
  assert.equal(latestReading(unsorted, {}, now).latest, now - 20000)
  assert.equal(
    latestReading(
      {
        ...result(0),
        rows: [
          {
            recorded: time,
            reading: 0
          }
        ]
      },
      {
        timestampField: 'recorded',
        field: 'reading'
      },
      now
    ).latest,
    now
  )
  assert.deepEqual(latestReading(result(null), {}, now), {
    latest: null,
    invalid: false
  })
  assert.deepEqual(latestReading(result(0, null), {}, now), {
    latest: null,
    invalid: false
  })
  assert.equal(durationLabel(300), '5m 0s')
})

test('invalid timestamps, metadata-only rows and future clocks cannot masquerade as healthy readings', () => {
  for (const row of [
    {
      _time: time,
      table: 0
    },
    {
      _time: time,
      _value: NaN
    },
    { _value: 2 },
    {
      _time: 'not-a-date',
      _value: 2
    },
    ...result(-10).rows
  ]) {
    assert.equal(
      latestReading(
        {
          ...result(0),
          rows: [row]
        },
        {},
        now
      ).invalid,
      true
    )
  }
})

test('availability alerts use a moving timeout window and keep query failure distinct from missing readings', () => {
  const query = alertQuery(rule, time)
  assert.equal(query.from, new Date(now - 300000).toISOString())
  assert.equal(query.to, time)

  for (const [age, state] of [
    [null, 'firing'],
    [301, 'firing'],
    [300, 'firing'],
    [299, 'normal'],
    [0, 'normal']
  ] as const) {
    assert.equal(evaluateAlertCondition(rule, result(age), time).state, state)
  }

  assert.equal(evaluateAlertCondition(rule, result(0, null), time).state, 'firing')
  assert.equal(
    evaluateAlertCondition(
      rule,
      {
        ...result(0),
        rows: [{ _value: 10 }]
      },
      time
    ).state,
    'error'
  )
  assert.equal(
    evaluateAlertCondition(
      rule,
      {
        ...result(0),
        truncated: true
      },
      time
    ).state,
    'error'
  )
  assert.throws(
    () =>
      alertQuery(
        {
          ...rule,
          query: 'SELECT value FROM readings'
        },
        time
      ),
    /time range macros/
  )
  assert.equal(
    alertQuery(
      {
        ...rule,
        condition: undefined
      },
      time
    ).from,
    undefined
  )
  assert.equal(
    evaluateAlertCondition(
      {
        ...rule,
        condition: undefined
      },
      result(0),
      time
    ).state,
    'normal'
  )
})

test('no-data duration is required for saved rules and previews', () => {
  assert.equal(
    alertRuleSchema.safeParse({
      ...rule,
      noDataFor: undefined
    }).success,
    false
  )
  assert.equal(
    alertPreviewSchema.safeParse({
      ...rule,
      noDataFor: undefined
    }).success,
    false
  )
  assert.equal(
    alertPreviewSchema.safeParse({
      ...rule,
      noDataFor: 0
    }).success,
    false
  )
})

test('availability emails and inbox present duration semantics for firing and recovery', () => {
  for (const state of ['firing', 'normal'] as const) {
    const message = formatAlertNotification(
      rule,
      {
        state,
        value: state === 'firing' ? null : 12,
        time,
        lastSeen: state === 'firing' ? null : time
      },
      'Test source'
    )
    assert.ok(message.text.includes('No data for: 5m 0s'))
    assert.ok(message.html.includes('Data age'))
    assert.ok(!message.text.includes('Threshold: > 80'))
  }

  assert.equal(
    notificationCondition({
      condition: 'no_data',
      value: null,
      threshold: 300,
      operator: 'gte'
    }).value,
    'No readings'
  )
})

test('no-data episodes preview without delivery, deduplicate firing and recover only on valid readings', async () => {
  const { AlertService } = await import('~~/server/features/alerts/application/alert.service')
  const { MemoryStore } = await import('../support/memory-application')
  const store = new MemoryStore()
  const accountId = randomUUID()
  let response = result(null)
  let fail = false
  const sent: string[] = []
  const service = new AlertService(
    store,
    {
      listSources: async () => [],
      validateSources: async () => {},
      query: async (request) => {
        assert.equal(request.from, new Date(now - 300000).toISOString())
        assert.equal(request.to, time)

        if (fail) {
          throw new Error('Upstream unavailable')
        }

        return response
      }
    },
    {
      list: async () => [
        {
          id: accountId,
          name: 'Test SMTP',
          host: 'smtp.example.test',
          port: 587,
          security: 'starttls',
          username: '',
          fromEmail: 'observed@example.test',
          fromName: 'Observed',
          hasPassword: false
        }
      ],
      send: async (_account, _recipient, message) => {
        sent.push(message.subject)
      }
    },
    { now: () => new Date(now) }
  )
  const input = {
    ...rule,
    smtpAccountId: accountId,
    emailRecipients: ['reader@example.test']
  }
  const saved = await service.saveAlert(input)
  assert.equal((await service.previewAlert(input)).state, 'firing')
  assert.equal(sent.length, 0)
  await service.evaluateAlert(saved.id)
  await service.evaluateAlert(saved.id)
  assert.equal(sent.length, 1)
  assert.equal(store.notifications[0]?.condition, 'no_data')
  assert.equal(store.notifications[0]?.threshold, 300)
  fail = true
  assert.equal((await service.evaluateAlert(saved.id))?.state, 'error')
  assert.equal(sent.length, 1)
  fail = false
  response = result(-10)
  assert.equal((await service.evaluateAlert(saved.id))?.state, 'error')
  assert.equal(store.notifications.length, 1)
  response = result(15)
  assert.equal((await service.evaluateAlert(saved.id))?.state, 'normal')
  await service.evaluateAlert(saved.id)
  assert.equal(sent.length, 2)
  assert.deepEqual(
    store.notifications.map(item => item.state),
    ['firing', 'recovered']
  )
  assert.equal(store.notifications[1]?.lastSeen, new Date(now - 15000).toISOString())
})

test('cosmetic edits of older threshold rules preserve evaluation while availability changes reset it', async () => {
  const { AlertService } = await import('~~/server/features/alerts/application/alert.service')
  const { MemoryStore } = await import('../support/memory-application')
  const store = new MemoryStore()
  const service = new AlertService(
    store,
    {
      listSources: async () => [],
      validateSources: async () => {},
      query: async () => result(0)
    },
    {
      list: async () => [],
      send: async () => {}
    },
    { now: () => new Date(now) }
  )
  const input = {
    ...rule,
    condition: undefined,
    noDataFor: undefined,
    timestampField: undefined
  }
  const saved = await service.saveAlert(input)
  await service.evaluateAlert(saved.id)
  const updated = await service.saveAlert(
    {
      ...input,
      name: 'Renamed',
      condition: 'threshold',
      noDataFor: 300,
      timestampField: ''
    },
    saved.id
  )
  assert.equal(updated.evaluation?.state, 'normal')
  assert.equal(
    (
      await service.saveAlert(
        {
          ...rule,
          noDataFor: 600
        },
        saved.id
      )
    ).evaluation,
    undefined
  )
})
