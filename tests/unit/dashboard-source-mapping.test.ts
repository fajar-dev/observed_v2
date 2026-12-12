import type { ResourceLifecycle } from '~~/server/domain/resource-lifecycle'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { dashboardSchema } from '#shared/domain/dashboard'
import type { DashboardDefinition } from '#shared/domain/dashboard'
import type { DataSource } from '#shared/domain/data-source'
import type { ResourceStore } from '~~/server/domain/resource-repository'
import type { DashboardPersistence } from '~~/server/features/dashboards/domain/dashboard.repository'
import { DashboardService } from '~~/server/features/dashboards/application/dashboard.service'
import { DashboardJsonImporter } from '~~/server/features/dashboards/infrastructure/dashboard-json-importer'
import { DashboardDiagnostics } from '~~/server/features/dashboards/application/dashboard-diagnostics'
import { VariableResolver } from '~~/server/features/queries/application/variable-resolver'
import {
  mapDashboardSources,
  dashboardSourceIssues,
  dashboardSourceIds
} from '#shared/utils/dashboard-source-mapping'

const old = randomUUID()
const first: DataSource = {
  id: randomUUID(),
  name: 'Primary',
  url: 'http://metrics.test',
  database: 'metrics',
  organization: 'test',
  queryLanguage: 'flux',
  hasSecret: true
}
const second = {
  ...first,
  id: randomUUID(),
  name: 'Secondary'
}

function document(): DashboardDefinition {
  return dashboardSchema.parse({
    name: 'Imported metrics',
    description: '',
    range: '1h',
    refresh: 0,
    panels: [
      {
        id: randomUUID(),
        title: 'Server CPU',
        type: 'stat',
        span: 6,
        dataSourceId: old,
        dataSourceVariable: 'dsMetrics',
        query: 'values ${Bucket} ${server}'
      }
    ],
    variables: [
      {
        name: 'dsMetrics',
        type: 'datasource',
        label: 'Source',
        values: [old],
        current: old
      },
      {
        name: 'Bucket',
        type: 'query',
        query: 'buckets()',
        label: '',
        values: ['metrics'],
        current: 'metrics',
        dataSourceId: old
      },
      {
        name: 'server',
        type: 'query',
        query: 'devices ${Bucket}',
        label: '',
        values: ['A'],
        current: '$__all',
        includeAll: true,
        multi: true,
        dataSourceId: old
      }
    ]
  })
}

test('legacy dashboard tags are discarded by validation and imports without changing query tags', () => {
  const importer = new DashboardJsonImporter()
  const native = {
    ...document(),
    tags: ['retired']
  }
  assert.equal(Object.hasOwn(dashboardSchema.parse(native), 'tags'), false)

  for (const input of [native, { dashboard: native }]) {
    const imported = importer.convert(input, first).dashboard
    assert.equal(Object.hasOwn(imported, 'tags'), false)
    assert.equal(Object.hasOwn(JSON.parse(JSON.stringify(imported)), 'tags'), false)
    assert.equal(imported.panels[0]!.query, native.panels[0]!.query)
  }

  const imported = importer.convert(
    {
      title: 'Legacy metrics',
      tags: ['retired'],
      panels: [
        {
          title: 'Host readings',
          type: 'timeseries',
          targets: [
            {
              measurement: 'metrics',
              select: [
                [
                  {
                    type: 'field',
                    params: ['value']
                  }
                ]
              ],
              tags: [
                {
                  key: 'host',
                  value: 'api-01'
                }
              ]
            }
          ]
        }
      ]
    },
    first
  ).dashboard
  assert.equal(Object.hasOwn(imported, 'tags'), false)
  assert.match(imported.panels[0]!.query, /"host" = 'api-01'/)
})

test('native exports remap panels, bound variables, source choices and selected values without modifying the input', () => {
  const original = document()
  const result = mapDashboardSources(original, [first, second], first.id).dashboard
  assert.equal(result.panels[0]!.dataSourceId, first.id)
  assert.equal(result.panels[0]!.dataSourceVariable, 'dsMetrics')
  assert.equal(result.variables![0]!.current, first.id)
  assert.deepEqual(result.variables![0]!.values, [first.id, second.id])

  for (const variable of result.variables!.slice(1)) {
    assert.equal(variable.dataSourceId, first.id)
    assert.equal(variable.dataSourceVariable, 'dsMetrics')
  }

  assert.equal(result.variables![2]!.current, '$__all')
  assert.deepEqual(dashboardSourceIssues(result, [first, second], true), [])
  assert.equal(original.panels[0]!.dataSourceId, old)
  assert.equal(original.variables![0]!.current, old)
})

test('existing local sources and deliberate static variable bindings are retained across multi-source imports', () => {
  const input = document()
  input.panels.push({
    ...input.panels[0]!,
    id: randomUUID(),
    title: 'Secondary panel',
    dataSourceVariable: undefined,
    dataSourceId: second.id
  })
  input.variables!.push({
    name: 'Static',
    type: 'query',
    label: '',
    values: [],
    current: '',
    dataSourceId: second.id,
    query: 'static choices'
  })
  const result = mapDashboardSources(input, [first, second], first.id).dashboard
  assert.equal(result.panels[1]!.dataSourceId, second.id)
  assert.equal(result.variables!.at(-1)!.dataSourceId, second.id)
  assert.equal(result.variables!.at(-1)!.dataSourceVariable, null)
  const unresolved = mapDashboardSources(input, [first, second], null)
  assert.ok(unresolved.warnings.some(message => message.includes('Server CPU')))
  assert.ok(
    dashboardSourceIssues(unresolved.dashboard, [first, second], true).some(message =>
      message.includes('dsMetrics')
    )
  )
})

test('preview performs no metric queries, diagnostics resolve mapped sources, and save rejects stale references with resource names', async () => {
  let calls = 0
  const sources = {
    listSources: async () => [first, second],
    validateSources: async () => {},
    query: async (input: { dataSourceId: string }) => {
      calls++
      assert.equal(input.dataSourceId, first.id)

      return {
        columns: ['_value'],
        rows: [{ _value: 10 }],
        duration: 1,
        truncated: false
      }
    }
  }
  const resolver = new VariableResolver(sources.query, sources.listSources)
  const checker = new DashboardDiagnostics(sources.query, input => resolver.resolve(input))
  let saved: unknown
  const repository = {
    create: async (_resource: string, input: unknown) => {
      saved = input
    }
  } as unknown as ResourceStore & DashboardPersistence & ResourceLifecycle
  const service = new DashboardService(
    repository,
    sources,
    new DashboardJsonImporter(),
    resolver,
    checker
  )
  const preview = await service.importDashboard({
    document: document(),
    dataSourceId: first.id
  })
  assert.equal(calls, 0)
  const diagnostic = await service.diagnoseDashboard(preview.dashboard, true)
  assert.deepEqual(diagnostic.variables.errors, {})
  assert.equal(diagnostic.panels[0]!.status, 'ready')
  await service.saveDashboard({
    ...preview.dashboard,
    variables: diagnostic.variables.variables
  })
  assert.ok(saved)
  await assert.rejects(
    () => service.saveDashboard(document()),
    (error: unknown) => {
      const failure = error as { data: { message: string } }
      assert.match(failure.data.message, /Panel "Server CPU"/)
      assert.match(failure.data.message, /Variable "Bucket"/)

      return true
    }
  )
  await assert.rejects(
    () =>
      service.importDashboard({
        document: document(),
        dataSourceId: old
      }),
    /selected default data source is no longer available/
  )
})

test('explicit bindings distinguish multiple source variables and static query sources', async () => {
  const requested: string[] = []
  const resolver = new VariableResolver(
    async (input) => {
      requested.push(input.dataSourceId)

      return {
        columns: ['value'],
        rows: [{ value: 'A' }],
        duration: 0,
        truncated: false
      }
    },
    async () => [first, second]
  )
  const input = document()
  input.variables = [
    {
      name: 'sourceA',
      type: 'datasource',
      label: '',
      values: [first.id],
      current: first.id
    },
    {
      name: 'sourceB',
      type: 'datasource',
      label: '',
      values: [second.id],
      current: second.id
    },
    {
      name: 'bound',
      type: 'query',
      label: '',
      values: [],
      current: '',
      dataSourceVariable: 'sourceB',
      dataSourceId: first.id,
      query: 'choices'
    },
    {
      name: 'static',
      type: 'query',
      label: '',
      values: [],
      current: '',
      dataSourceVariable: null,
      dataSourceId: first.id,
      query: 'choices'
    }
  ]
  const result = await resolver.resolve({
    variables: input.variables,
    dataSourceId: first.id,
    range: '1h'
  })
  assert.deepEqual(result.errors, {})
  assert.deepEqual(requested, [second.id, first.id])
})

test('invalid native files report field paths and wrapped native files remain supported', () => {
  const importer = new DashboardJsonImporter()
  assert.throws(
    () =>
      importer.convert(
        {
          ...document(),
          panels: [
            {
              ...document().panels[0],
              span: 50
            }
          ]
        },
        first
      ),
    (error: unknown) => {
      assert.match((error as { data: { message: string } }).data.message, /panels.0.span/)

      return true
    }
  )
  assert.equal(
    importer.convert({ dashboard: document() }, first).dashboard.name,
    'Imported metrics'
  )
})

test('source dependencies include selected source variables without locking unrelated dropdown choices', () => {
  const dashboard = mapDashboardSources(document(), [first, second], first.id).dashboard

  for (const panel of dashboard.panels) {
    panel.dataSourceId = null
  }

  for (const variable of dashboard.variables!.filter(variable => variable.type === 'query')) {
    variable.dataSourceId = null
  }

  assert.deepEqual(dashboardSourceIds(dashboard), [first.id])
  assert.deepEqual(dashboardSourceIssues(dashboard, [first, second], true), [])
})
