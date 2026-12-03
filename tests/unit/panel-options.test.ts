import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defaultPanelOptions, panelOptionsSchema } from '#shared/domain/panel'
import { metricColor } from '~~/app/features/queries/domain/metric-format'
import { seriesColor, transformResults } from '~~/app/features/queries/domain/time-series'
import { fieldMetricOptions } from '~~/app/features/queries/domain/field-appearance'
import { stepCurve } from '~~/app/features/queries/utils/chart-curves'
import { panelFieldNames, reindexQueryAliases } from '~~/app/features/panels/utils/panel-options'

const thresholds = [
  {
    value: 80,
    color: '#ff0000'
  },
  {
    value: 60,
    color: '#ffff00'
  }
]

test('threshold colors use inclusive sorted boundaries, support lower danger values and fixed color', () => {
  const settings = {
    ...defaultPanelOptions(),
    color: '#00ff00',
    thresholds
  }

  for (const [value, expected] of [
    [-1, '#00ff00'],
    [59.99, '#00ff00'],
    [60, '#ffff00'],
    [79.99, '#ffff00'],
    [80, '#ff0000']
  ] as const) {
    assert.equal(metricColor(value, settings), expected)
  }

  assert.equal(
    metricColor(100, {
      ...settings,
      colorMode: 'fixed'
    }),
    '#00ff00'
  )
  assert.equal(
    metricColor(10, {
      ...settings,
      color: '#ff0000',
      thresholds: [
        {
          value: 20,
          color: '#00ff00'
        }
      ]
    }),
    '#ff0000'
  )
  assert.equal(
    seriesColor(
      {
        label: 'Metric',
        points: [
          {
            x: 0,
            y: 80
          }
        ]
      },
      0,
      {
        ...settings,
        colorMode: 'thresholds'
      }
    ),
    '#ff0000'
  )
})

test('percentage thresholds respect explicit ranges and ratio units', () => {
  const settings = {
    ...defaultPanelOptions(),
    color: '#00ff00',
    thresholds,
    thresholdMode: 'percentage' as const
  }
  assert.equal(
    metricColor(180, {
      ...settings,
      min: 100,
      max: 200
    }),
    '#ff0000'
  )
  assert.equal(
    metricColor(0.8, {
      ...settings,
      unit: 'percentRatio'
    }),
    '#ff0000'
  )
  assert.equal(
    metricColor(0.59, {
      ...settings,
      unit: 'percentRatio'
    }),
    '#00ff00'
  )
})

test('table order survives column renaming and field settings inherit correctly', () => {
  const options = {
    ...defaultPanelOptions(),
    renameFields: { value: 'Reading' },
    fieldOrder: ['value', 'host'],
    fieldOptions: {
      value: {
        unit: 'suffix:mm',
        decimals: 3
      }
    }
  }
  const [result] = transformResults(
    [
      {
        columns: ['host', 'value', 'time'],
        rows: [
          {
            host: 'A',
            value: 1,
            time: '2026-01-01'
          }
        ],
        duration: 0,
        truncated: false
      }
    ],
    options
  )
  assert.deepEqual(result!.columns, ['Reading', 'host', 'time'])
  assert.equal(result!.rows[0]!.Reading, 1)
  assert.equal(fieldMetricOptions('Reading', options).unit, 'suffix:mm')
  assert.equal(fieldMetricOptions('Reading', options).decimals, 3)
  assert.deepEqual(panelFieldNames(['_value'], [{ _field: 'temperature' }], options), [
    '_value',
    'temperature',
    'value'
  ])
})

test('step before and step after produce distinct line and closed area geometry', () => {
  const points = [
    [0, 0],
    [10, 5]
  ] as const
  assert.equal(stepCurve('stepBefore').line(points), 'M0,0L0,5L10,5')
  assert.equal(stepCurve('stepAfter').line(points), 'M0,0L10,0L10,5')
  assert.equal(
    stepCurve('stepAfter').area(points, [
      [0, 0],
      [10, 0]
    ]),
    'M0,0L10,0L10,5L10,0L10,0L0,0Z'
  )
  assert.equal(stepCurve('stepBefore').line([]), '')
})

test('query display names follow their query after removal and empty query compaction', () => {
  const aliases = {
    0: 'First',
    1: 'Blank query',
    2: 'Third'
  }
  assert.deepEqual(reindexQueryAliases(aliases, [0, 2]), {
    0: 'First',
    1: 'Third'
  })
  assert.deepEqual(reindexQueryAliases(aliases, [1, 2]), {
    0: 'Blank query',
    1: 'Third'
  })
  assert.equal(reindexQueryAliases(undefined, [0]), undefined)
})

test('bar and area domains include zero by default, honor explicit bounds and support negative readings', async () => {
  const { numericDomain } = await import('~~/app/features/queries/utils/chart-definition')
  const rows = [3_000_000, 3_150_000].map(top => ({
    x: 0,
    value: top,
    base: 0,
    top,
    series: 'A',
    label: 'A',
    secondary: false
  }))
  const options = defaultPanelOptions()
  assert.equal(numericDomain(rows, options, true)[0], 0)
  assert.equal(numericDomain(rows, options, false)[0], 3_000_000)
  assert.equal(
    numericDomain(
      rows,
      {
        ...options,
        min: 3_000_000,
        max: 3_200_000
      },
      true
    )[0],
    3_000_000
  )
  const negative = rows.map(row => ({
    ...row,
    top: -row.top,
    value: -row.value
  }))
  const domain = numericDomain(negative, options, true)
  assert.ok(domain[0] < 0 && domain[1] >= 0)
})

test('panel contracts reject invalid axis bounds, field overrides and ambiguous thresholds', () => {
  assert.equal(
    panelOptionsSchema.safeParse({
      min: 5,
      max: 5
    }).success,
    false
  )
  assert.equal(
    panelOptionsSchema.safeParse({
      min: 10,
      max: 5
    }).success,
    false
  )
  assert.equal(
    panelOptionsSchema.safeParse({
      min: 0,
      max: 1
    }).success,
    true
  )
  assert.equal(
    panelOptionsSchema.safeParse({
      fieldOptions: {
        value: {
          min: 10,
          max: 5
        }
      }
    }).success,
    false
  )
  assert.equal(
    panelOptionsSchema.safeParse({
      thresholds: [
        {
          value: 10,
          color: '#008800'
        },
        {
          value: 10,
          color: '#aa0000'
        }
      ]
    }).success,
    false
  )
})

test('metric field names do not resolve inherited object properties as appearance settings', () => {
  const options = defaultPanelOptions()
  const rows = [
    {
      constructor: 42,
      toString: 10
    }
  ]
  const transformed = transformResults(
    [
      {
        columns: ['constructor', 'toString'],
        rows,
        duration: 1,
        truncated: false
      }
    ],
    options
  )
  assert.deepEqual(transformed[0]?.columns, ['constructor', 'toString'])
  assert.deepEqual(transformed[0]?.rows, rows)
  assert.equal(fieldMetricOptions('constructor', options).unit, 'none')
  assert.equal(fieldMetricOptions('toString', options).unit, 'none')
})

test('editor validation keeps messages readable while naming affected field overrides', async () => {
  const { panelValidationMessage } = await import('~~/app/features/panels/utils/panel-options')
  const message = 'Maximum must be greater than minimum.'
  assert.equal(
    panelValidationMessage([
      {
        path: ['options', 'max'],
        message
      }
    ]),
    message
  )
  assert.equal(
    panelValidationMessage([
      {
        path: ['options', 'fieldOptions', 'latency', 'max'],
        message
      }
    ]),
    'latency · ' + message
  )
})
