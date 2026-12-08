import { expect, test } from 'bun:test'
import { randomUUID } from 'node:crypto'
import { panelOptionsSchema, defaultPanelOptions } from '#shared/domain/panel'
import { sensorMarkerSchema } from '#shared/domain/dashboard-design'
import { dashboardSchema } from '#shared/domain/dashboard'
import {
  defaultMapViewport,
  sensorMapMode,
  mapCoordinate,
  mapAttribution,
  mapTileUrlSchema
} from '#shared/domain/sensor-map'
import { DashboardJsonImporter } from '~~/server/features/dashboards/infrastructure/dashboard-json-importer'
import { optionsForVisualization } from '~~/app/features/panels/utils/panel-options'

const marker = {
  id: randomUUID(),
  label: 'Pier 1',
  series: 'strain',
  x: 25,
  y: 50
}

test('map modes retain existing image coordinates and default empty new maps to OpenStreetMap', () => {
  expect(sensorMapMode({})).toBe('openstreetmap')
  expect(sensorMapMode({ imageSource: 'https://example.test/plan.png' })).toBe('image')
  expect(sensorMapMode({ sensorMarkers: [marker] })).toBe('image')
  expect(
    sensorMapMode({
      mapMode: 'openstreetmap',
      imageSource: 'https://example.test/plan.png'
    })
  ).toBe('openstreetmap')
  expect(mapCoordinate(89, 190)).toEqual({
    latitude: 85,
    longitude: -170
  })
  expect(mapCoordinate(-89, -190)).toEqual({
    latitude: -85,
    longitude: 170
  })
})

test('geographic contracts reject missing/partial/out-of-range marker coordinates and unsafe tile URLs', () => {
  expect(sensorMarkerSchema.safeParse(marker).success).toBe(true)
  expect(
    sensorMarkerSchema.safeParse({
      ...marker,
      latitude: 0
    }).success
  ).toBe(false)
  expect(
    panelOptionsSchema.safeParse({
      mapMode: 'openstreetmap',
      sensorMarkers: [marker]
    }).success
  ).toBe(false)
  expect(
    panelOptionsSchema.safeParse({
      mapMode: 'openstreetmap',
      sensorMarkers: [
        {
          ...marker,
          latitude: 0,
          longitude: 0
        }
      ]
    }).success
  ).toBe(true)

  for (const latitude of [NaN, Infinity, 86, -86]) {
    expect(
      sensorMarkerSchema.safeParse({
        ...marker,
        latitude,
        longitude: 0
      }).success
    ).toBe(false)
  }

  for (const longitude of [NaN, Infinity, 181, -181]) {
    expect(
      sensorMarkerSchema.safeParse({
        ...marker,
        latitude: 0,
        longitude
      }).success
    ).toBe(false)
  }

  for (const zoom of [1, 20, 1.5]) {
    expect(
      panelOptionsSchema.safeParse({
        mapViewport: {
          ...defaultMapViewport,
          zoom
        }
      }).success
    ).toBe(false)
  }

  for (const url of [
    'javascript:alert(1)',
    'https://user:secret@tiles.test/{z}/{x}/{y}',
    'https://tiles.test/{z}/{x}',
    'https://tiles.test/#/{z}/{x}/{y}'
  ]) {
    expect(mapTileUrlSchema.safeParse(url).success).toBe(false)
  }

  expect(mapTileUrlSchema.safeParse('http://tiles.internal/{z}/{x}/{y}.png').success).toBe(true)
  expect(mapAttribution('<img src=x onerror=alert(1)>')).not.toContain('<img')
  expect(mapAttribution('Provider & Co')).toContain('Provider &amp; Co')
  expect(mapAttribution()).toContain('https://www.openstreetmap.org/copyright')
})

test('native dashboard imports retain geographic maps and remove map-only options for other charts', () => {
  const options = panelOptionsSchema.parse({
    mapMode: 'openstreetmap',
    mapViewport: defaultMapViewport,
    mapTileUrl: 'https://tiles.test/{z}/{x}/{y}.png',
    mapTileCredit: 'Example provider',
    sensorMarkers: [
      {
        ...marker,
        latitude: -6.2,
        longitude: 106.8
      }
    ]
  })
  const definition = dashboardSchema.parse({
    name: 'Structure locations',
    description: '',
    range: '1h',
    refresh: 0,
    panels: [
      {
        id: randomUUID(),
        type: 'sensor-map',
        title: 'Pier sensors',
        span: 12,
        query: '',
        dataSourceId: null,
        options
      }
    ]
  })
  const imported = new DashboardJsonImporter().convert(
    JSON.parse(JSON.stringify(definition)),
    null
  ).dashboard
  expect(imported.panels[0]!.options).toMatchObject(options)
  expect(optionsForVisualization('sensor-map', options)).toMatchObject(options)
  const line = optionsForVisualization('line', {
    ...defaultPanelOptions(),
    ...options
  })

  for (const key of ['mapMode', 'mapViewport', 'mapTileUrl', 'mapTileCredit', 'sensorMarkers']) {
    expect(key in line).toBe(false)
  }
})
