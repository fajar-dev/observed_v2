import {
  toValueSeries,
  toSensorMapSeries,
  reduceDisplayValue
} from '~~/app/features/queries/domain/time-series'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { dashboardSchema } from '#shared/domain/dashboard'
import { dashboardDesignSchema } from '#shared/domain/dashboard-design'
import { defaultPanelOptions, panelSchema } from '#shared/domain/panel'
import {
  applyPanelPreset,
  designThemes,
  designPalettes,
  panelPresets
} from '#shared/domain/design-catalog'
import { optionsForVisualization } from '~~/app/features/panels/utils/panel-options'
import {
  dashboardDesignStyle,
  panelDesignOptions,
  panelSurfaceStyle
} from '~~/app/features/design/utils/design-style'
import { DashboardJsonImporter } from '~~/server/features/dashboards/infrastructure/dashboard-json-importer'

const panel = panelSchema.parse({
  id: randomUUID(),
  title: 'Strain',
  type: 'line',
  span: 6,
  x: 3,
  y: 2,
  height: 5,
  dataSourceId: randomUUID(),
  query: 'from(bucket: "sensors")',
  options: {
    unit: 'suffix:µε',
    min: -250,
    max: 250,
    reducer: 'mean',
    thresholds: [
      {
        value: 200,
        color: '#ff0000'
      }
    ],
    fieldOptions: { strain: { displayName: 'Pier 1' } }
  }
})

test('every visual preset preserves measurements, limits, queries and geometry without stale style settings', () => {
  assert.equal(new Set(panelPresets.map(item => item.id)).size, panelPresets.length)
  assert.equal(panelPresets.length, 38)

  for (const preset of panelPresets) {
    const styled = applyPanelPreset(panel, preset)
    assert.ok(panelSchema.safeParse(styled).success, preset.id)

    for (const key of [
      'id',
      'title',
      'span',
      'x',
      'y',
      'height',
      'dataSourceId',
      'query'
    ] as const) {
      assert.deepEqual(styled[key], panel[key], preset.id)
    }

    for (const key of ['unit', 'min', 'max', 'reducer', 'thresholds', 'fieldOptions'] as const) {
      assert.deepEqual(styled.options![key], panel.options![key], preset.id)
    }
  }

  const dashed = applyPanelPreset(
    panel,
    panelPresets.find(item => item.id === 'line-dash')!
  )
  const clean = applyPanelPreset(
    dashed,
    panelPresets.find(item => item.id === 'line-clean')!
  )
  assert.equal(clean.options!.strokeStyle, 'solid')
  assert.equal(panel.options!.strokeStyle, undefined)
})

test('dashboard themes and panel overrides resolve without changing saved configuration', () => {
  assert.equal(designThemes.length, 12)
  assert.equal(designPalettes.length, 12)
  const settings = {
    ...defaultPanelOptions(),
    surface: {
      background: '#ffffff',
      accent: '#a855f7'
    }
  }
  const inherited = panelDesignOptions(settings, { theme: 'midnight' })
  assert.equal(inherited.surface!.background, '#ffffff')
  assert.equal(inherited.surface!.accent, '#a855f7')
  assert.equal(inherited.surface!.foreground, '#0f172a')
  assert.equal(
    panelSurfaceStyle({
      background: '#ffffff',
      opacity: 30
    }).backgroundColor,
    'color-mix(in srgb, #ffffff 30%, transparent)'
  )
  assert.equal(inherited.surface!.style, 'glass')
  assert.equal(
    panelDesignOptions(defaultPanelOptions(), {
      theme: 'midnight',
      surface: {
        background: '#ffffff',
        accent: '#ef4444'
      }
    }).surface!.accent,
    '#ef4444'
  )
  assert.equal(
    panelDesignOptions(defaultPanelOptions(), {
      theme: 'midnight',
      surface: { background: '#ffffff' }
    }).surface!.foreground,
    '#0f172a'
  )
  assert.ok(inherited.palette!.length)
  assert.equal(settings.surface.background, '#ffffff')
  assert.equal(
    panelSurfaceStyle({
      style: 'filled',
      accent: '#ffffff'
    }).color,
    '#0f172a'
  )
  assert.equal(
    panelSurfaceStyle({
      style: 'filled',
      accent: '#000000'
    }).color,
    '#f8fafc'
  )
  assert.notEqual(panelSurfaceStyle({ style: 'glass' }).backdropFilter, undefined)
  assert.ok(
    dashboardDesignStyle({ theme: 'engineering' }).backgroundImage?.includes('linear-gradient')
  )
})

test('native import and JSON round trips retain theme and bound sensor markers; inactive map options are removed', () => {
  const marker = {
    id: randomUUID(),
    label: 'Pier 1',
    series: 'strain',
    x: 25,
    y: 70,
    shape: 'diamond' as const
  }
  const map = {
    ...panel,
    type: 'sensor-map' as const,
    options: {
      ...panel.options!,
      imageSource: 'https://example.test/bridge.png',
      sensorMarkers: [marker],
      surface: { style: 'glass' as const }
    }
  }
  const document = dashboardSchema.parse({
    name: 'Bridge',
    description: '',
    range: '1h',
    refresh: 0,
    appearance: {
      theme: 'midnight',
      image: 'https://example.test/site.png',
      imageOpacity: 20
    },
    panels: [map]
  })
  const imported = new DashboardJsonImporter().convert(
    JSON.parse(JSON.stringify(document)),
    null
  ).dashboard
  assert.deepEqual(imported.appearance, document.appearance)
  assert.deepEqual(imported.panels[0]!.options!.sensorMarkers, [marker])
  assert.deepEqual(optionsForVisualization('sensor-map', map.options).sensorMarkers, [marker])
  const line = optionsForVisualization('line', map.options)
  assert.equal(line.sensorMarkers, undefined)
  assert.equal(line.imageSource, undefined)
  assert.equal(line.surface!.style, 'glass')
  assert.equal(
    dashboardSchema.parse({
      ...document,
      appearance: undefined
    }).appearance,
    undefined
  )
})

test('design input rejects executable CSS, unsafe images, unbounded coordinates and duplicate marker IDs', () => {
  for (const input of [
    { background: 'url(javascript:alert(1))' },
    { image: 'javascript:alert(1)' },
    { image: 'https://user:password@example.test/a.png' },
    { imageOpacity: 101 },
    { surface: { accent: 'red;position:fixed' } }
  ]) {
    assert.equal(dashboardDesignSchema.safeParse(input).success, false)
  }

  const marker = {
    id: randomUUID(),
    label: 'Sensor',
    series: 'strain',
    x: 50,
    y: 50
  }

  for (const sensorMarkers of [
    [
      {
        ...marker,
        x: 101
      }
    ],
    [
      {
        ...marker,
        y: -1
      }
    ],
    [
      {
        ...marker,
        series: ''
      }
    ],
    [marker, marker],
    Array.from({ length: 51 }, () => ({
      ...marker,
      id: randomUUID()
    }))
  ]) {
    assert.equal(
      panelSchema.safeParse({
        ...panel,
        options: {
          ...panel.options,
          sensorMarkers
        }
      }).success,
      false
    )
  }
})

test('sensor maps can bind fifty distinct series while ordinary charts retain their bounded series count', () => {
  const response = {
    columns: ['_time', '_field', '_value', 'sensor'],
    duration: 1,
    truncated: false,
    rows: Array.from({ length: 60 }, (_, index) => ({
      _time: '2026-12-07T00:00:00Z',
      _field: 'strain',
      _value: index / 100000,
      sensor: 'SG-' + index
    }))
  }
  assert.equal(toValueSeries([response], defaultPanelOptions()).length, 24)
  const series = toValueSeries([response], defaultPanelOptions(), 50)
  assert.equal(series.length, 50)
  assert.equal(series[1]!.samples![0]!.value, 0.00001)
  assert.equal(new Set(series.map(item => item.id)).size, 50)
})

test('sensor maps discover later series and collect readings only for bound markers', () => {
  const response = {
    columns: ['_time', '_field', '_value', 'sensor'],
    duration: 1,
    truncated: false,
    rows: Array.from({ length: 74 }, (_, index) => ({
      _time: '2026-12-08T00:00:00Z',
      _field: 'strain',
      _value: index / 100000,
      sensor: 'SG-' + index
    }))
  }
  const options = defaultPanelOptions()
  const catalog = toSensorMapSeries([response], options)
  assert.equal(catalog.length, 74)
  assert.ok(catalog.every(item => item.samples === undefined && !item.points.length))
  const selected = catalog[73]!
  const readings = toSensorMapSeries([response], options, [selected.id!])
  assert.equal(readings.length, 1)
  assert.equal(readings[0]!.id, selected.id)
  assert.equal(reduceDisplayValue(readings[0]!, 'last'), 0.00073)
  assert.deepEqual(toSensorMapSeries([response], options, []), [])
  assert.equal(toValueSeries([response], options).length, 24)
})
