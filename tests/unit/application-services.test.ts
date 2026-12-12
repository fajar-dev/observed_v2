import { fakeAlertDelivery } from '../support/fake-alert-delivery'
import { MemoryStore } from '../support/memory-application'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import type { DataSourceAccess, AlertDeliveryAccess } from '~~/server/domain/ports'
import type { QueryResponse } from '#shared/domain/query'
import { CredentialVault } from '~~/server/platform/security/credential-vault'
import { DataSourceService } from '~~/server/features/data-sources/application/data-source.service'
import { AlertService } from '~~/server/features/alerts/application/alert.service'

test('credential encryption authenticates ciphertext and uses a unique IV', () => {
  const vault = new CredentialVault(randomBytes(32).toString('base64'))
  const first = vault.encrypt('test-credential')
  assert.equal(vault.decrypt(first), 'test-credential')
  assert.notEqual(first, vault.encrypt('test-credential'))
  const tampered = Buffer.from(first, 'base64')
  tampered[tampered.length - 1]! ^= 1
  assert.throws(() => vault.decrypt(tampered.toString('base64')))
  assert.throws(() => new CredentialVault('invalid-key'))
})

test('data source service conceals credentials and preserves them during editing', async () => {
  const store = new MemoryStore()
  let credential: string | undefined
  const service = new DataSourceService(
    store,
    new CredentialVault(randomBytes(32).toString('base64')),
    {
      query: async (source) => {
        credential = source.secret

        return {
          columns: ['value'],
          rows: [{ value: 42 }],
          duration: 1,
          truncated: false
        }
      }
    }
  )
  const input = {
    name: 'Local',
    url: 'http://localhost:8086',
    queryLanguage: 'flux' as const,
    organization: 'test',
    database: 'metrics',
    secret: 'credential'
  }
  const source = await service.saveSource(input)
  assert.equal(source.hasSecret, true)
  assert.equal('ciphertext' in source, false)
  assert.equal('secret' in source, false)
  const updated = await service.saveSource(
    {
      ...input,
      name: 'Edited',
      secret: undefined
    },
    source.id
  )
  assert.equal(updated.hasSecret, true)
  await service.query({
    dataSourceId: source.id,
    query: 'query',
    range: '1h'
  })
  assert.equal(credential, 'credential')
  await store.create('dashboards', {
    name: 'Usage',
    description: '',
    range: '1h',
    refresh: 0,
    panels: [
      {
        id: randomUUID(),
        title: 'Usage',
        type: 'line',
        span: 6,
        dataSourceId: source.id,
        query: 'cpu',
        additionalQueries: []
      }
    ]
  })
  await assert.rejects(() => service.deleteSource(source.id), /Remove this data source/)
})

test('alert delivery retries individual recipients and emits recovery only after firing', async () => {
  const store = new MemoryStore()
  const sourceId = randomUUID()
  const accountId = randomUUID()
  const first = 'first@example.test'
  const second = 'second@example.test'
  let value = 90
  let failOnce = true
  const deliveries: string[] = []
  const response = (): QueryResponse => ({
    columns: ['_time', '_value'],
    rows: [
      {
        _time: new Date().toISOString(),
        _value: value
      }
    ],
    duration: 1,
    truncated: false
  })
  const sources: DataSourceAccess = {
    listSources: async () => [
      {
        id: sourceId,
        name: 'Production InfluxDB',
        url: 'http://influx.example.test',
        queryLanguage: 'flux',
        organization: 'test',
        database: 'metrics',
        hasSecret: true
      }
    ],
    validateSources: async () => {},
    query: async () => response()
  }
  const email: AlertDeliveryAccess = fakeAlertDelivery(
    [first, second],
    async (id, recipient, message) => {
      assert.equal(id, accountId)
      assert.ok(message.text.includes(`Sent to ${recipient} by Observed.`))
      assert.ok(message.html.includes(`Sent to ${recipient} by Observed.`))
      assert.ok(
        !message.html.includes(recipient === first ? second : first),
        'Each footer must show only its own recipient'
      )
      assert.ok(message.text.includes('Data source: Production InfluxDB'))
      assert.ok(message.text.includes('Threshold: > 80'))
      deliveries.push(
        recipient + ':' + (message.subject.includes('Firing:') ? 'firing' : 'recovery')
      )

      if (recipient === second && failOnce) {
        failOnce = false

        throw new Error('temporary failure')
      }
    }
  )
  const alerts = new AlertService(store, sources, email, { now: () => new Date() })
  const rule = await alerts.saveAlert({
    name: 'CPU',
    dataSourceId: sourceId,
    query: 'cpu',
    range: '1h',
    delivery: {
      method: 'email',
      emailHookId: accountId
    },

    enabled: true,
    operator: 'gt',
    reducer: 'last',
    field: '_value',
    threshold: 80,
    interval: 60,
    pendingFor: 0
  })
  const initial = await alerts.evaluateAlert(rule.id)
  assert.equal(initial?.state, 'firing')
  assert.match(initial?.deliveryError ?? '', /Some alert deliveries failed/)
  await alerts.evaluateAlert(rule.id)
  assert.equal(deliveries.filter(message => message === first + ':firing').length, 1)
  assert.equal(deliveries.filter(message => message === second + ':firing').length, 2)
  value = 10
  assert.equal((await alerts.evaluateAlert(rule.id))?.state, 'normal')
  assert.equal(deliveries.filter(message => message.endsWith(':recovery')).length, 2)
  await alerts.evaluateAlert(rule.id)
  assert.equal(deliveries.filter(message => message.endsWith(':recovery')).length, 2)
  assert.equal('notifiedTargets' in (await alerts.get(rule.id)), false)
})

test('alert preview returns its query data from one execution without sending notifications', async () => {
  const store = new MemoryStore()
  let executions = 0
  const queryResult: QueryResponse = {
    columns: ['_time', '_value'],
    rows: [
      {
        _time: '2026-11-19T00:00:00Z',
        _value: 90
      }
    ],
    duration: 12,
    truncated: false
  }
  const sources: DataSourceAccess = {
    listSources: async () => [],
    validateSources: async () => {},
    query: async () => {
      executions++

      return queryResult
    }
  }
  const email: AlertDeliveryAccess = fakeAlertDelivery([], async () =>
    assert.fail('A preview must never send Email notifications')
  )
  const service = new AlertService(store, sources, email, {
    now: () => new Date('2026-11-19T00:00:00Z')
  })
  const preview = await service.previewAlert({
    dataSourceId: randomUUID(),
    query: 'cpu',
    range: '1h',
    field: '_value',
    operator: 'gt',
    reducer: 'last',
    threshold: 80,
    interval: 60,
    pendingFor: 0
  })
  assert.equal(executions, 1)
  assert.equal(preview.state, 'firing')
  assert.equal(preview.value, 90)
  assert.deepEqual(preview.queryResult, queryResult)
})

test('in-app alerts work without Email, deduplicate episodes and honor pending, mute and pause', async () => {
  const store = new MemoryStore()
  const sourceId = randomUUID()
  let value = 0.7
  let now = new Date('2026-11-20T00:00:00Z')
  let queryFails = false
  const sources: DataSourceAccess = {
    listSources: async () => [
      {
        id: sourceId,
        name: 'Service metrics',
        url: 'http://influx.test',
        queryLanguage: 'flux',
        organization: 'test',
        database: 'metrics',
        hasSecret: true
      }
    ],
    validateSources: async () => {},
    query: async () => {
      if (queryFails) {
        throw new Error('offline')
      }

      return {
        columns: ['_value'],
        rows: [{ _value: value }],
        duration: 1,
        truncated: false
      }
    }
  }
  const service = new AlertService(
    store,
    sources,
    fakeAlertDelivery([], async () => assert.fail('No Alert Hooks')),
    { now: () => now }
  )
  const input = {
    name: 'Instance latency',
    dataSourceId: sourceId,
    query: 'latency',
    range: '1h' as const,
    delivery: { method: 'in-app' },

    enabled: true,
    operator: 'gt' as const,
    reducer: 'last' as const,
    field: '_value',
    threshold: 0.5,
    interval: 60,
    pendingFor: 60
  }
  const rule = await service.saveAlert(input)
  assert.equal((await service.evaluateAlert(rule.id))?.state, 'pending')
  assert.equal(store.notifications.length, 0)
  now = new Date(now.getTime() + 60000)
  await service.evaluateAlert(rule.id)
  await service.evaluateAlert(rule.id)
  assert.deepEqual(
    store.notifications.map(item => item.state),
    ['firing']
  )
  assert.equal(store.notifications[0]?.sourceName, 'Service metrics')
  queryFails = true
  await service.evaluateAlert(rule.id)
  assert.equal(store.notifications.length, 1)
  queryFails = false
  await service.evaluateAlert(rule.id)
  now = new Date(now.getTime() + 60000)
  await service.evaluateAlert(rule.id)
  assert.equal(
    store.notifications.length,
    1,
    'Query errors must not create a second firing episode'
  )
  value = 0.2
  await service.evaluateAlert(rule.id)
  await service.evaluateAlert(rule.id)
  assert.deepEqual(
    store.notifications.map(item => item.state),
    ['firing', 'recovered']
  )
  await service.saveAlert(
    {
      ...input,
      pendingFor: 0,
      muteUntil: '2026-11-21T00:00:00Z'
    },
    rule.id
  )
  value = 0.8
  await service.evaluateAlert(rule.id)
  assert.equal(store.notifications.length, 2)
  await service.saveAlert(
    {
      ...input,
      pendingFor: 0,
      enabled: false
    },
    rule.id
  )
  await service.evaluateAlert(rule.id)
  assert.equal(store.notifications.length, 2)
  await service.saveAlert(
    {
      ...input,
      pendingFor: 0,
      muteUntil: null
    },
    rule.id
  )
  await service.evaluateAlert(rule.id)
  assert.deepEqual(
    store.notifications.map(item => item.state),
    ['firing', 'recovered', 'firing']
  )
})

test('dashboard restore keeps distinct identities and row membership for panels with matching titles', async () => {
  const { DashboardService } =
    await import('~~/server/features/dashboards/application/dashboard.service')
  const { DashboardJsonImporter } =
    await import('~~/server/features/dashboards/infrastructure/dashboard-json-importer')
  const store = new MemoryStore()
  const sourceId = randomUUID()
  const rowId = randomUUID()
  const panel = {
    title: 'Temperature',
    type: 'line' as const,
    span: 6,
    height: 5,
    query: 'temperature',
    additionalQueries: [],
    dataSourceId: sourceId
  }
  const original = {
    name: 'Metrics',
    description: '',
    range: '1h' as const,
    refresh: 0,
    revision: 1,
    sections: [
      {
        id: rowId,
        title: 'Group',
        y: 0
      }
    ],
    panels: [
      {
        ...panel,
        id: randomUUID(),
        x: 0,
        y: 1,
        sectionId: rowId
      },
      {
        ...panel,
        id: randomUUID(),
        x: 6,
        y: 1,
        sectionId: rowId
      }
    ]
  }
  const saved = await store.create('dashboards', {
    ...original,
    importMetadata: {
      sourceDocument: JSON.stringify(original),
      warnings: []
    }
  })
  const source = {
    id: sourceId,
    name: 'Metrics',
    url: 'http://influx.example.test',
    queryLanguage: 'flux' as const,
    organization: 'test',
    database: 'metrics',
    hasSecret: false
  }
  const sources: DataSourceAccess = {
    listSources: async () => [source],
    validateSources: async () => {},
    query: async () => assert.fail('Restore must not execute queries')
  }
  const service = new DashboardService(
    store,
    sources,
    new DashboardJsonImporter(),
    { resolve: async () => assert.fail('No variable resolution needed') },
    { check: async () => assert.fail('No diagnostics needed') }
  )
  const repaired = await service.repairDashboard(saved.id, { dataSourceId: sourceId })
  assert.deepEqual(
    repaired.panels.map(item => item.id),
    original.panels.map(item => item.id)
  )
  assert.deepEqual(
    repaired.panels.map(item => item.sectionId),
    [rowId, rowId]
  )
  assert.equal(new Set(repaired.panels.map(item => item.id)).size, 2)
})

test('a scheduled alert removed after candidate selection is skipped without querying or notifying', async () => {
  const store = new MemoryStore()
  const sources: DataSourceAccess = {
    listSources: async () => [],
    validateSources: async () => {},
    query: async () => assert.fail('A missing scheduled rule must not query its source')
  }
  const service = new AlertService(
    store,
    sources,
    fakeAlertDelivery([], async () => assert.fail('A missing rule must not notify')),
    { now: () => new Date() }
  )
  const id = randomUUID()
  assert.equal(await service.evaluateAlert(id, true), undefined)
  await assert.rejects(() => service.evaluateAlert(id), { statusCode: 404 })
})
