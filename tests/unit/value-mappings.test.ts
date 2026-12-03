import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createError } from 'h3'
import { valueMappingsSchema } from '#shared/domain/value-mapping'
import { defaultPanelOptions, panelOptionsSchema } from '#shared/domain/panel'
import { findValueMapping } from '#shared/utils/value-mappings'
import {
  formatMetric,
  formatTableCell,
  metricColor
} from '~~/app/features/queries/domain/metric-format'
import { fieldMetricOptions } from '~~/app/features/queries/domain/field-appearance'
import {
  toValueSeries,
  toTimeSeries,
  reduceDisplayValue,
  seriesColor
} from '~~/app/features/queries/domain/time-series'
import { grafanaAppearance } from '~~/server/features/dashboards/infrastructure/grafana-appearance'
import { DashboardJsonImporter } from '~~/server/features/dashboards/infrastructure/dashboard-json-importer'
import type { QueryResponse } from '#shared/domain/query'

Object.assign(globalThis, { createError })
const mappings = valueMappingsSchema.parse([
  {
    type: 'value',
    value: 0,
    text: 'Offline',
    color: '#ff0000'
  },
  {
    type: 'range',
    from: -10,
    to: 10,
    text: 'Normal',
    color: '#00ff00'
  },
  {
    type: 'null',
    text: 'Unavailable',
    color: '#999999'
  },
  {
    type: 'value',
    value: true,
    text: 'On'
  }
])
const options = {
  ...defaultPanelOptions(),
  unit: 'percentRatio',
  valueMappings: mappings
}
const response = (values: (number | string | null | boolean)[]): QueryResponse => ({
  columns: ['_time', '_value', '_field', 'device'],
  rows: values.map((value, index) => ({
    _time: new Date(index * 1000).toISOString(),
    _value: value,
    _field: 'reading',
    device: 'A'
  })),
  duration: 0,
  truncated: false
})

test('mapping precedence, inclusive ranges, open bounds and scalar identity', () => {
  assert.equal(findValueMapping('0', mappings)?.text, 'Offline')
  assert.equal(findValueMapping(0, mappings)?.text, 'Offline')

  for (const value of [-10, -0.5, 10]) {
    assert.equal(findValueMapping(value, mappings)?.text, 'Normal')
  }

  assert.equal(findValueMapping(11, mappings), undefined)
  assert.equal(findValueMapping('5', mappings), undefined)
  assert.equal(findValueMapping(null, mappings)?.text, 'Unavailable')
  assert.equal(findValueMapping('null', mappings), undefined)
  assert.equal(findValueMapping(false, mappings), undefined)
  assert.equal(findValueMapping(true, mappings)?.text, 'On')
  assert.equal(
    findValueMapping(100, [
      {
        type: 'range',
        from: 5,
        to: null,
        text: 'Above'
      }
    ])?.text,
    'Above'
  )
  assert.equal(
    valueMappingsSchema.safeParse([
      {
        type: 'range',
        from: 5,
        to: 1
      }
    ]).success,
    false
  )
  assert.equal(valueMappingsSchema.safeParse(Array(101).fill({ type: 'null' })).success, false)
  assert.equal(
    valueMappingsSchema.safeParse([
      {
        type: 'value',
        value: Infinity
      }
    ]).success,
    false
  )
})

test('mapping text bypasses units, optional color bypasses thresholds, field overrides can inherit or clear', () => {
  assert.equal(formatMetric(0, options), 'Offline')
  assert.equal(formatTableCell('reading', null, options), 'Unavailable')
  assert.equal(metricColor(0, options), '#ff0000')
  assert.equal(formatMetric(15, options), '1,500%')
  assert.equal(
    formatMetric(0, {
      ...options,
      valueMappings: [
        {
          type: 'value',
          value: 0,
          text: ''
        }
      ]
    }),
    ''
  )
  assert.equal(
    formatMetric(0, {
      ...options,
      valueMappings: [
        {
          type: 'value',
          value: 0,
          color: '#ff0000'
        }
      ]
    }),
    '0%'
  )
  const custom = {
    ...options,
    fieldOptions: {
      reading: { valueMappings: [] },
      other: {}
    }
  }
  assert.equal(formatTableCell('reading', 0, custom), '0%')
  assert.equal(formatMetric(0, fieldMetricOptions('other', custom)), 'Offline')
  assert.equal(
    seriesColor(
      {
        label: 'Reading',
        points: [
          {
            x: 0,
            y: 0
          }
        ]
      },
      0,
      {
        ...options,
        colorMode: 'thresholds'
      }
    ),
    options.color
  )
})

test('null and string metric values remain distinct from empty results and numeric chart geometry', () => {
  const results = [response([3, null])]
  const series = toValueSeries(results, options)
  assert.equal(series.length, 1)
  assert.equal(reduceDisplayValue(series[0]!, 'last'), null)
  assert.equal(reduceDisplayValue(series[0]!, 'lastNotNull'), 3)
  assert.equal(reduceDisplayValue(series[0]!, 'mean'), 3)
  assert.deepEqual(toTimeSeries(results)[0]!.points, [
    {
      x: 0,
      y: 3
    }
  ])
  assert.equal(
    reduceDisplayValue(toValueSeries([response(['ready'])], options)[0]!, 'last'),
    'ready'
  )
  assert.equal(reduceDisplayValue(toValueSeries([response([null])], options)[0]!, 'mean'), null)
  assert.deepEqual(toValueSeries([response([])], options), [])
  assert.equal(results[0]!.rows[1]!._value, null)
})

test('Grafana default, legacy and field mappings convert with explicit unsupported warnings', () => {
  const notes: string[] = []
  const appearance = grafanaAppearance(
    {
      fieldConfig: {
        defaults: {
          mappings: [
            {
              type: 'value',
              options: {
                0: {
                  text: 'Offline',
                  color: 'red'
                }
              }
            },
            {
              type: 'range',
              options: {
                from: 1,
                to: 10,
                result: {
                  text: 'Normal',
                  color: 'green'
                }
              }
            },
            {
              type: 'special',
              options: {
                match: 'null',
                result: {
                  text: 'Missing',
                  color: 'gray'
                }
              }
            },
            {
              type: 'regex',
              options: { pattern: '.*' }
            },
            {
              type: 'range',
              options: {
                from: 10,
                to: 1,
                result: { text: 'Invalid' }
              }
            }
          ]
        },
        overrides: [
          {
            matcher: {
              id: 'byName',
              options: 'reading'
            },
            properties: [
              {
                id: 'mappings',
                value: []
              }
            ]
          }
        ]
      }
    },
    notes
  )
  assert.equal(appearance.valueMappings?.length, 3)
  assert.equal(
    grafanaAppearance({ options: { reduceOptions: { calcs: ['lastNotNull'] } } }, []).reducer,
    'lastNotNull'
  )
  assert.equal(appearance.valueMappings?.[0]?.color, '#f2495c')
  assert.equal(formatMetric(null, appearance), 'Missing')
  assert.deepEqual(appearance.fieldOptions.reading?.valueMappings, [])
  assert.equal(notes.length, 2)
  assert.match(notes.join(' '), /regex.*unsupported/)
  const legacy = grafanaAppearance(
    {
      valueMaps: [
        {
          value: 'null',
          text: 'Missing'
        },
        {
          value: '0',
          text: 'Zero'
        }
      ],
      rangeMaps: [
        {
          from: '1',
          to: '10',
          text: 'Normal'
        }
      ]
    },
    []
  )
  assert.equal(formatMetric(0, legacy), 'Zero')
  assert.equal(formatMetric(null, legacy), 'Missing')
  assert.equal(formatMetric(5, legacy), 'Normal')
})

test('native JSON import retains mappings and field overrides through validation and export', () => {
  const sourceId = '8ba7a537-c2cb-45c4-aeb6-07dc49d5bd1b'
  const definition = {
    name: 'Mapped readings',
    description: '',
    range: '1h',
    refresh: 0,
    panels: [
      {
        id: sourceId,
        title: 'Status',
        type: 'stat',
        span: 12,
        height: 5,
        query: 'reading',
        dataSourceId: sourceId,
        options: {
          ...options,
          fieldOptions: {
            reading: {
              valueMappings: [
                {
                  type: 'null',
                  text: 'Missing'
                }
              ]
            }
          }
        }
      }
    ]
  }
  const converted = new DashboardJsonImporter().convert(
    JSON.parse(JSON.stringify(definition)),
    null
  )
  const persisted = panelOptionsSchema.parse(
    JSON.parse(JSON.stringify(converted.dashboard.panels[0]!.options))
  )
  assert.deepEqual(persisted.valueMappings, mappings)
  assert.equal(persisted.fieldOptions.reading?.valueMappings?.[0]?.text, 'Missing')
})

test('classic Grafana dashboard import preserves mappings through panel conversion', () => {
  const source = {
    id: '8ba7a537-c2cb-45c4-aeb6-07dc49d5bd1b',
    name: 'Metrics',
    queryLanguage: 'flux' as const,
    url: 'http://localhost:8086',
    database: 'metrics',
    organization: 'test',
    hasSecret: true
  }
  const result = new DashboardJsonImporter().convert(
    {
      title: 'Mapped dashboard',
      panels: [
        {
          type: 'stat',
          title: 'Status',
          targets: [{ query: 'reading' }],
          fieldConfig: {
            defaults: {
              mappings: [
                {
                  type: 'special',
                  options: {
                    match: 'null',
                    result: {
                      text: 'Unavailable',
                      color: 'red'
                    }
                  }
                }
              ]
            }
          },
          options: { reduceOptions: { calcs: ['lastNotNull'] } }
        }
      ]
    },
    source
  )
  const options = result.dashboard.panels[0]!.options!
  assert.equal(options.reducer, 'lastNotNull')
  assert.equal(formatMetric(null, options), 'Unavailable')
  assert.equal(options.valueMappings?.[0]?.color, '#f2495c')
  assert.equal(
    result.dashboard.importMetadata?.warnings.some(warning =>
      warning.includes('Value mappings require review')
    ),
    false
  )
})
