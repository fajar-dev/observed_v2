import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defaultPanelOptions, panelOptionsSchema } from '#shared/domain/panel'
import { panelFormContext } from '~~/app/features/panels/domain/panel-form-context'
import {
  seriesColor,
  toTimeSeries,
  toSensorMapSeries
} from '~~/app/features/queries/domain/time-series'
import { prepareChartData, unpackChartData } from '~~/app/features/queries/application/chart-data'
import {
  optionsForVisualization,
  reindexQueryOptions
} from '~~/app/features/panels/utils/panel-options'
import { panelDesignOptions } from '~~/app/features/design/utils/design-style'
import { thresholdRuleBands, thresholdRuleColor } from '#shared/utils/threshold-rules'
import { metricColor } from '~~/app/features/queries/domain/metric-format'
import {
  chartThresholdBands,
  chartThresholdPieces
} from '~~/app/features/queries/domain/chart-thresholds'
import { canvasChartOptions } from '~~/app/features/queries/utils/canvas-chart-options'

const base = defaultPanelOptions()
const green = '#00ff00'
const yellow = '#ffff00'
const red = '#ff0000'

test('form capabilities follow returned series rather than assuming one series per query', () => {
  assert.equal(panelFormContext('line', base, 1).stacking, false)
  assert.equal(panelFormContext('line', base, 2).stacking, true)
  assert.equal(panelFormContext('line', base).stacking, true)
  assert.equal(
    panelFormContext(
      'line',
      {
        ...base,
        stacking: 'normal'
      },
      1
    ).stacking,
    true
  )
  assert.equal(panelFormContext('line', base, 1).tooltipMode, false)
  assert.equal(
    panelFormContext('bar', {
      ...base,
      showAxes: false
    }).axisLabels,
    false
  )
  assert.equal(
    panelFormContext('bar', {
      ...base,
      showAxes: false
    }).grid,
    false
  )
  assert.equal(
    panelFormContext('stat', {
      ...base,
      statColorMode: 'none',
      statGraphMode: 'none'
    }).colors,
    false
  )
  assert.equal(
    panelFormContext('stat', {
      ...base,
      statColorMode: 'none',
      statGraphMode: 'area'
    }).colors,
    true
  )
  assert.equal(
    panelFormContext('table', {
      ...base,
      tableCellMode: 'auto'
    }).mappingColors,
    false
  )
  assert.equal(
    panelFormContext('table', {
      ...base,
      tableCellMode: 'color-background'
    }).mappingColors,
    true
  )

  for (const type of ['image', 'text'] as const) {
    assert.equal(panelFormContext(type, base).colors, false)
  }
})

test('operator color rules retain signed strict boundaries, authored priority and legacy behavior', () => {
  const rules = [
    {
      value: 0,
      operator: 'lt' as const,
      color: yellow
    },
    {
      value: 80,
      operator: 'gt' as const,
      color: red
    }
  ]

  for (const [value, color] of [
    [-1, yellow],
    [0, green],
    [80, green],
    [80.00001, red]
  ] as const) {
    assert.equal(thresholdRuleColor(value, rules, green), color)
  }

  const overlapping = [
    {
      value: 80,
      operator: 'gte' as const,
      color: red
    },
    {
      value: 60,
      operator: 'gte' as const,
      color: yellow
    }
  ]
  assert.equal(thresholdRuleColor(90, overlapping, green), yellow)
  assert.equal(thresholdRuleColor(90, [...overlapping].reverse(), green), red)
  assert.equal(
    thresholdRuleColor(
      90,
      overlapping.map(({ operator: _operator, ...rule }) => rule),
      green
    ),
    red
  )
  const equality = [
    {
      value: 0,
      operator: 'lte' as const,
      color: yellow
    },
    {
      value: 0,
      operator: 'gte' as const,
      color: red
    }
  ]
  assert.equal(panelOptionsSchema.safeParse({ thresholds: equality }).success, true)
  assert.equal(thresholdRuleColor(0, equality, green), red)
  assert.equal(
    panelOptionsSchema.safeParse({ thresholds: [equality[0], equality[0]] }).success,
    false
  )
})

test('disjoint chart bands match rule evaluation at exact values and open intervals', () => {
  const predicates = ['lt', 'lte', 'gt', 'gte'] as const

  for (const first of predicates) {
    for (const second of predicates) {
      const rules = [
        {
          value: -1,
          operator: first,
          color: yellow
        },
        {
          value: 1,
          operator: second,
          color: red
        }
      ]
      const before = structuredClone(rules)
      const bands = thresholdRuleBands(rules, green)

      for (const value of [-100, -1.01, -1, -0.99, 0, 0.99, 1, 1.01, 100]) {
        const matches = bands.filter(
          band =>
            (band.value === undefined || band.value === value)
            && (band.lt === undefined || value < band.lt)
            && (band.lte === undefined || value <= band.lte)
            && (band.gt === undefined || value > band.gt)
            && (band.gte === undefined || value >= band.gte)
        )
        assert.equal(matches.length, 1, `${first}/${second}: ${value}`)
        assert.equal(matches[0]!.color, thresholdRuleColor(value, rules, green))
      }

      assert.deepEqual(rules, before)
    }
  }

  const options = {
    ...base,
    color: green,
    colorMode: 'thresholds' as const,
    thresholdMode: 'percentage' as const,
    min: 100,
    max: 200,
    thresholds: [
      {
        value: 60,
        operator: 'gt' as const,
        color: red
      }
    ]
  }
  assert.equal(metricColor(160, options), green)
  assert.equal(metricColor(161, options), red)
  assert.deepEqual(chartThresholdBands(undefined, options), [
    {
      lte: 160,
      color: green
    },
    {
      gt: 160,
      color: red
    }
  ])
})

test('query identity and colors survive worker packing, query removal and dashboard palette inheritance', () => {
  const results = [0, 1].map(queryIndex => ({
    queryIndex,
    queryCount: 2,
    columns: ['_time', '_value', '_field'],
    rows: [
      {
        _time: '2026-01-01T00:00:00Z',
        _value: 70,
        _field: 'acc'
      }
    ],
    duration: 1,
    truncated: false
  }))
  const options = {
    ...base,
    colorMode: 'palette' as const,
    queryColors: {
      0: yellow,
      1: red
    }
  }
  const series = unpackChartData(
    prepareChartData({
      results,
      options,
      type: 'line'
    })
  )
  assert.deepEqual(
    series.map(item => seriesColor(item, 0, options)),
    [yellow, red]
  )
  assert.deepEqual(
    toTimeSeries(results, undefined, options).map(item => item.queryIndex),
    [0, 1]
  )
  assert.deepEqual(reindexQueryOptions(options.queryColors, [1]), { 0: red })
  assert.equal(
    seriesColor(series[1]!, 0, {
      ...options,
      colorMode: 'fixed',
      color: green
    }),
    green
  )
  const inherited = panelDesignOptions(base, { palette: [yellow, red] })
  assert.deepEqual(inherited.palette, [yellow, red])
  assert.deepEqual(
    panelDesignOptions(
      {
        ...base,
        palette: [green]
      },
      { palette: [yellow] }
    ).palette,
    [green]
  )
  assert.equal(optionsForVisualization('gauge', options).queryColors, undefined)
})

test('new appearance options reach the renderer and are removed for incompatible visualizations', () => {
  const options = {
    ...base,
    pointSize: 9,
    showPoints: true,
    areaFill: 'gradient' as const,
    barWidth: 35,
    barShowValues: true
  }
  const series = [
    {
      label: 'Sensor',
      points: [
        {
          x: 1,
          y: 2
        },
        {
          x: 2,
          y: 3
        }
      ]
    }
  ]
  const render = (type: 'area' | 'bar') =>
    canvasChartOptions(
      series,
      type,
      options,
      false,
      undefined,
      {
        width: 800,
        height: 400
      },
      [green],
      {
        text: '#000000',
        grid: '#cccccc',
        background: '#ffffff'
      }
    ).series as {
      symbolSize: number
      barMaxWidth: string
      label: { show: boolean }
      areaStyle: { color: { type: string } }
    }[]
  assert.equal(render('area')[0]!.symbolSize, 9)
  assert.equal(render('area')[0]!.areaStyle.color.type, 'linear')
  assert.equal(render('bar')[0]!.barMaxWidth, '35%')
  assert.equal(render('bar')[0]!.label.show, true)
  assert.equal(optionsForVisualization('line', options).areaFill, undefined)
  assert.equal(optionsForVisualization('area', options).barWidth, undefined)
  assert.equal(optionsForVisualization('bar', options).pointSize, undefined)
  const percentage = optionsForVisualization('line', {
    ...base,
    colorMode: 'thresholds',
    thresholdMode: 'percentage',
    fieldOptions: {
      acc: {
        min: 0,
        max: 10
      }
    }
  })
  assert.equal(percentage.fieldOptions!.acc!.max, 10)
})

test('field discovery detects history without retaining chart points or samples', () => {
  const result = {
    columns: ['_time', '_field', '_value'],
    rows: [
      {
        _time: '2026-01-01T00:00:00Z',
        _field: 'acc',
        _value: 1
      },
      {
        _time: '2026-01-01T00:00:01Z',
        _field: 'acc',
        _value: 2
      }
    ],
    duration: 1,
    truncated: false
  }
  const series = toSensorMapSeries([result], base)
  assert.equal(series[0]!.hasHistory, true)
  assert.deepEqual(series[0]!.points, [])
  assert.equal(series[0]!.samples, undefined)
  assert.equal(
    toSensorMapSeries(
      [
        {
          ...result,
          rows: result.rows.slice(0, 1)
        }
      ],
      base
    )[0]!.hasHistory,
    false
  )
})

test('native chart mapping retains finite boundary stops and bypasses empty constant gradients', () => {
  const bands = chartThresholdBands(undefined, {
    ...base,
    colorMode: 'thresholds',
    color: green,
    thresholds: [
      {
        value: 80,
        operator: 'gt',
        color: red
      }
    ]
  })
  assert.equal(
    chartThresholdPieces(bands).some(piece => piece.value === 80),
    true
  )
  assert.deepEqual(chartThresholdPieces([{ color: red }]), [])
  const options = {
    ...base,
    colorMode: 'thresholds' as const,
    thresholdDisplay: 'segments' as const,
    thresholds: [
      {
        value: 80,
        operator: 'lt' as const,
        color: red
      },
      {
        value: 80,
        operator: 'gte' as const,
        color: red
      }
    ],
    fieldOptions: { strain: { color: green } }
  }
  const render = canvasChartOptions(
    [
      {
        label: 'Strain',
        field: 'strain',
        points: [
          {
            x: 1,
            y: 90
          }
        ]
      }
    ],
    'line',
    options,
    false,
    undefined,
    {
      width: 800,
      height: 400
    },
    [green],
    {
      text: '#000000',
      grid: '#cccccc',
      background: '#ffffff'
    }
  )
  assert.deepEqual(render.visualMap, [])
  assert.equal((render.series as { lineStyle: { color: string } }[])[0]!.lineStyle.color, red)
})

test('incomplete threshold drafts keep the preview stable while Apply still rejects them', () => {
  const draft = {
    ...base,
    colorMode: 'thresholds' as const,
    thresholdDisplay: 'segments' as const,
    color: green,
    thresholds: [
      {
        operator: 'gt' as const,
        value: 80,
        color: red
      }
    ]
  }
  Reflect.set(draft.thresholds[0]!, 'value', undefined)
  assert.equal(thresholdRuleColor(90, draft.thresholds, green), green)
  assert.deepEqual(thresholdRuleBands(draft.thresholds, green), [])
  assert.deepEqual(chartThresholdBands(undefined, draft), [])
  assert.equal(panelOptionsSchema.safeParse(draft).success, false)
})
