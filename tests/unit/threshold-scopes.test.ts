import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defaultPanelOptions, panelOptionsSchema } from '#shared/domain/panel'
import { sensorMarkerSchema } from '#shared/domain/dashboard-design'
import { thresholdSettingsSchema } from '#shared/domain/threshold'
import { sensorMapReadings } from '~~/app/features/panels/domain/sensor-map-readings'
import {
  newThresholdSettings,
  seriesMetricOptions,
  chartThresholdDisplay
} from '~~/app/features/queries/domain/threshold-settings'
import { toSensorMapSeries } from '~~/app/features/queries/domain/time-series'
import { canvasChartOptions } from '~~/app/features/queries/utils/canvas-chart-options'
import { reindexQueryOptions } from '~~/app/features/panels/utils/panel-options'

const green = '#00ff00'
const red = '#ff0000'
const yellow = '#ffff00'
const defaults = {
  ...defaultPanelOptions(),
  colorMode: 'thresholds' as const,
  color: green,
  thresholds: [
    {
      value: 100,
      operator: 'gte' as const,
      color: red
    }
  ]
}
const custom = (value: number) => ({
  color: green,
  colorMode: 'thresholds' as const,
  thresholdMode: 'absolute' as const,
  thresholds: [
    {
      value,
      operator: 'gt' as const,
      color: yellow
    }
  ]
})
const results = [0, 1].map(queryIndex => ({
  queryIndex,
  queryCount: 2,
  columns: ['_time', '_field', '_value', 'channel'],
  rows: [20, 50].map((value, index) => ({
    _time: new Date(1767225600000 + index * 60000).toISOString(),
    _field: 'value',
    _value: value,
    channel: String(queryIndex)
  })),
  duration: 1,
  truncated: false
}))

test('marker, query and panel thresholds resolve independently for image and geographic maps', () => {
  const series = toSensorMapSeries(results, defaults)
  const markers = series.map((item, index) =>
    sensorMarkerSchema.parse({
      id: index ? 'a2822986-4458-4dc7-93b1-dc953668fca4' : 'f078e513-0ee4-44cf-80f3-498dd9584647',
      label: 'Sensor ' + index,
      series: item.id,
      x: 20,
      y: 50,
      latitude: -7,
      longitude: 110
    })
  )
  const settings = {
    ...defaults,
    queryThresholds: { 0: custom(40) },
    sensorMarkers: markers
  }

  for (const mapMode of ['image', 'openstreetmap'] as const) {
    assert.deepEqual(
      sensorMapReadings(
        {
          ...settings,
          mapMode
        },
        results
      ).map(item => item.color),
      [yellow, green]
    )
    settings.sensorMarkers[1]!.thresholdOverride = {
      ...custom(30),
      unit: 'suffix:°C',
      decimals: 1
    }
    let readings = sensorMapReadings(
      {
        ...settings,
        mapMode
      },
      results
    )
    assert.equal(readings[1]!.color, yellow)
    assert.equal(readings[1]!.text, '50 °C')
    settings.sensorMarkers[1]!.thresholdOverride = {
      ...custom(30),
      reducer: 'min'
    }
    readings = sensorMapReadings(
      {
        ...settings,
        mapMode
      },
      results
    )
    assert.equal(readings[1]!.color, green)
    assert.equal(readings[1]!.text, '20')
    settings.sensorMarkers[1]!.thresholdOverride = undefined
  }

  assert.equal(
    sensorMapReadings(
      {
        ...settings,
        sensorMarkers: [
          {
            ...markers[0]!,
            series: 'missing'
          }
        ]
      },
      results
    )[0]!.text,
    '—'
  )
})

test('scoped contracts retain settings, reject invalid bounds and clone rule arrays without reactive proxies', () => {
  const settings = {
    ...defaults,
    queryThresholds: {
      1: {
        ...custom(40),
        min: 0,
        max: 60,
        unit: 'suffix:°C'
      }
    }
  }
  const parsed = panelOptionsSchema.parse(JSON.parse(JSON.stringify(settings)))
  assert.equal(parsed.queryThresholds![1]!.thresholds[0]!.value, 40)
  assert.equal(
    thresholdSettingsSchema.safeParse({
      ...custom(40),
      min: 50,
      max: 0
    }).success,
    false
  )
  assert.equal(
    panelOptionsSchema.safeParse({
      ...settings,
      queryThresholds: { 10: custom(40) }
    }).success,
    false
  )
  const copied = newThresholdSettings(settings)
  copied.thresholds[0]!.value = 900
  assert.equal(settings.thresholds[0]!.value, 100)
  assert.equal(
    seriesMetricOptions(
      {
        queryIndex: 1,
        field: 'value'
      },
      settings
    ).unit,
    'suffix:°C'
  )
  assert.equal(seriesMetricOptions({ queryIndex: 0 }, settings).thresholds[0]!.value, 100)
  assert.deepEqual(reindexQueryOptions(settings.queryThresholds, [1]), {
    0: settings.queryThresholds[1]
  })
})

test('time-series references and bar value colors have different defaults and target the configured query/axis', () => {
  assert.equal(chartThresholdDisplay('line', defaults), 'lines')
  assert.equal(chartThresholdDisplay('area', defaults), 'lines')
  assert.equal(chartThresholdDisplay('bar', defaults), 'segments')
  const series = [
    {
      label: 'North',
      field: 'strain',
      queryIndex: 0,
      points: [
        {
          x: 1,
          y: 50
        }
      ]
    },
    {
      label: 'South',
      field: 'temperature',
      queryIndex: 1,
      points: [
        {
          x: 1,
          y: 50
        }
      ]
    }
  ]
  const settings = {
    ...defaults,
    thresholdDisplay: 'off' as const,
    rightAxisFields: ['temperature'],
    queryThresholds: {
      1: {
        ...custom(40),
        thresholdDisplay: 'lines' as const
      }
    }
  }
  const render = (options = settings) =>
    canvasChartOptions(
      series,
      'line',
      options,
      false,
      undefined,
      {
        width: 800,
        height: 400
      },
      [green, green],
      {
        text: '#000000',
        grid: '#cccccc',
        background: '#ffffff'
      }
    )
  const option = render()
  const traces = option.series as {
    markLine: { data: { yAxis: number }[] }
    yAxisIndex: number
  }[]
  assert.equal(traces[0]!.markLine.data.length, 0)
  assert.equal(traces[1]!.markLine.data[0]!.yAxis, 40)
  assert.equal(traces[1]!.yAxisIndex, 1)
  assert.deepEqual(option.visualMap, [])
  const both = canvasChartOptions(
    series,
    'line',
    {
      ...settings,
      queryThresholds: {
        1: {
          ...custom(40),
          thresholdDisplay: 'both'
        }
      }
    },
    false,
    undefined,
    {
      width: 800,
      height: 400
    },
    [green, green],
    {
      text: '#000000',
      grid: '#cccccc',
      background: '#ffffff'
    }
  )
  assert.equal((both.visualMap as { seriesIndex: number }[])[0]!.seriesIndex, 1)
})

test('field thresholds override query defaults and markers remain the most specific scope', () => {
  const settings = {
    ...defaults,
    queryThresholds: { 0: custom(40) },
    fieldOptions: {
      value: {
        thresholdOverride: {
          ...custom(60),
          color: '#0000ff',
          reducer: 'min' as const
        }
      }
    }
  }
  const field = seriesMetricOptions(
    {
      field: 'value',
      queryIndex: 0
    },
    settings
  )
  assert.equal(field.thresholds[0]!.value, 60)
  assert.equal(field.reducer, 'min')
  assert.equal(field.color, '#0000ff')
  const marker = seriesMetricOptions(
    {
      field: 'value',
      queryIndex: 0
    },
    settings,
    {
      ...custom(10),
      unit: 'suffix:°C',
      reducer: 'max'
    }
  )
  assert.equal(marker.thresholds[0]!.value, 10)
  assert.equal(marker.reducer, 'max')
  assert.equal(marker.unit, 'suffix:°C')
})
