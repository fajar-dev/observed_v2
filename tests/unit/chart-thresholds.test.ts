import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defaultPanelOptions } from '#shared/domain/panel'
import { chartThresholdBands } from '~~/app/features/queries/domain/chart-thresholds'
import { canvasChartOptions } from '~~/app/features/queries/utils/canvas-chart-options'
import { toTimeSeries } from '~~/app/features/queries/domain/time-series'
import { reindexQueryOptions } from '~~/app/features/panels/utils/panel-options'

const settings = {
  ...defaultPanelOptions(),
  colorMode: 'thresholds' as const,
  thresholdDisplay: 'segments' as const,
  color: '#00ff00',
  thresholds: [
    {
      value: 80,
      color: '#ff0000'
    },
    {
      value: 60,
      color: '#ffff00'
    }
  ]
}

test('chart bands use sorted inclusive starting values without changing settings', () => {
  const before = structuredClone(settings)
  assert.deepEqual(chartThresholdBands('strain', settings), [
    {
      lt: 60,
      color: '#00ff00'
    },
    {
      gte: 60,
      lt: 80,
      color: '#ffff00'
    },
    {
      gte: 80,
      color: '#ff0000'
    }
  ])
  assert.deepEqual(settings, before)
  assert.equal(
    chartThresholdBands('strain', {
      ...settings,
      colorMode: 'fixed',
      thresholds: []
    }).length,
    0
  )
  assert.equal(
    chartThresholdBands('strain', {
      ...settings,
      fieldOptions: { strain: { color: '#ffffff' } }
    }).length,
    3
  )
  assert.deepEqual(
    chartThresholdBands('strain', {
      ...settings,
      thresholds: [
        {
          value: -20,
          color: '#ff0000'
        }
      ]
    })[0],
    {
      lt: -20,
      color: '#00ff00'
    }
  )
})

test('percentage bands honor per-field bounds and ratio scaling', () => {
  assert.equal(
    chartThresholdBands('strain', {
      ...settings,
      thresholdMode: 'percentage',
      fieldOptions: {
        strain: {
          min: 100,
          max: 200
        }
      }
    })[1]!.gte,
    160
  )
  assert.equal(
    chartThresholdBands(undefined, {
      ...settings,
      thresholdMode: 'percentage',
      unit: 'percentRatio'
    })[1]!.gte,
    0.6
  )
})

test('line, area and bar colors follow values, not a reducer, while retaining logical series and points', () => {
  const series = [
    {
      id: 'sensor',
      label: 'Sensor',
      field: 'strain',
      points: [
        {
          x: 1,
          y: 40
        },
        {
          x: 2,
          y: 90
        },
        {
          x: 3,
          y: 70
        }
      ]
    }
  ]
  const before = structuredClone(series)

  for (const type of ['line', 'area', 'bar'] as const) {
    const render = (reducer: 'last' | 'max') =>
      canvasChartOptions(
        series,
        type,
        {
          ...settings,
          reducer
        },
        false,
        undefined,
        {
          width: 800,
          height: 400
        },
        ['#ff0000'],
        {
          text: '#000000',
          grid: '#cccccc',
          background: '#ffffff'
        }
      )
    const last = render('last')
    assert.deepEqual(last.visualMap, render('max').visualMap)
    const maps = last.visualMap as { dimension: number }[]
    assert.equal(maps[0]!.dimension, 1)
    assert.equal((last.series as unknown[]).length, 1)
  }

  assert.deepEqual(series, before)
})

test('query labels take precedence without merging sensors, and removal keeps labels aligned', () => {
  const results = [0, 1].map(queryIndex => ({
    queryIndex,
    queryCount: 2,
    columns: ['_time', '_field', '_value', 'channel'],
    rows: [
      {
        _time: '2026-01-01T00:00:00Z',
        _field: 'value',
        _value: 70,
        channel: `ACC-${queryIndex}`
      }
    ],
    duration: 1,
    truncated: false
  }))
  const options = {
    ...settings,
    queryAliases: {
      0: 'X · ${__field.labels.channel}',
      1: 'Y'
    },
    fieldOptions: { value: { displayName: 'Old label' } }
  }
  const series = toTimeSeries(results, 'Old global label', options)
  assert.deepEqual(
    series.map(item => item.label),
    ['X · ACC-0', 'Y']
  )
  assert.notEqual(series[0]!.id, series[1]!.id)
  assert.equal(
    toTimeSeries(results, undefined, {
      ...options,
      queryAliases: { 0: '  ' }
    })[0]!.label,
    'Old label'
  )
  assert.deepEqual(reindexQueryOptions(options.queryAliases, [1]), { 0: 'Y' })
})
