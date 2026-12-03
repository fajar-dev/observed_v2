import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createError } from 'h3'
import { maxPanelImageBytes, panelImageSourceSchema } from '#shared/domain/panel-image'
import { optionsForVisualization } from '~~/app/features/panels/utils/panel-options'
import { defaultPanelOptions, panelUsesQueries } from '#shared/domain/panel'
import { DashboardJsonImporter } from '~~/server/features/dashboards/infrastructure/dashboard-json-importer'
import { DashboardDiagnostics } from '~~/server/features/dashboards/application/dashboard-diagnostics'
import {
  mapDashboardSources,
  dashboardSourceIssues,
  dashboardSourceIds
} from '#shared/utils/dashboard-source-mapping'
import type { DashboardDefinition } from '#shared/domain/dashboard'

Object.assign(globalThis, { createError })
const image =
  'data:image/png;base64,'
  + readFileSync(new URL('../../public/icons/icon_192x192.png', import.meta.url)).toString('base64')
const definition: DashboardDefinition = {
  name: 'Image dashboard',
  description: '',
  range: '1h',
  refresh: 0,
  panels: [
    {
      id: '8ba7a537-c2cb-45c4-aeb6-07dc49d5bd1b',
      title: 'Plan',
      type: 'image',
      dataSourceId: null,
      query: '',
      additionalQueries: [],
      span: 12,
      height: 8,
      options: {
        ...defaultPanelOptions(),
        imageSource: image,
        imageFit: 'contain',
        imageAlt: 'Example plan'
      }
    }
  ]
}

test('image sources validate URLs and embedded raster type, signature, and size', () => {
  for (const source of [
    image,
    'https://example.test/plan.png?version=2',
    'http://localhost:8080/image'
  ]) {
    assert.equal(panelImageSourceSchema.safeParse(source).success, true)
  }

  for (const source of [
    'javascript:alert(1)',
    'file:///tmp/picture.png',
    'data:image/svg+xml;base64,PHN2Zz4=',
    'data:image/png;base64,PGh0bWw+',
    'https://user:password@example.test/image',
    'https://example.test/' + 'a'.repeat(2048),
    'data:image/png;base64,' + Buffer.alloc(maxPanelImageBytes + 1).toString('base64')
  ]) {
    assert.equal(panelImageSourceSchema.safeParse(source).success, false, source.slice(0, 70))
  }

  assert.equal(
    panelImageSourceSchema.safeParse(image.replace('image/png', 'image/jpeg')).success,
    false
  )
  assert.equal(panelUsesQueries('image'), false)
  assert.equal(panelUsesQueries('text'), false)
  assert.equal(panelUsesQueries('line'), true)
})

test('image panels round trip native JSON without source dependencies or query diagnostics', async () => {
  const imported = new DashboardJsonImporter().convert(
    JSON.parse(JSON.stringify(definition)),
    null
  ).dashboard
  assert.equal(imported.panels[0]!.options!.imageSource, image)
  const remapped = mapDashboardSources(imported, [], null).dashboard
  assert.deepEqual(dashboardSourceIssues(remapped, [], true), [])
  assert.deepEqual(dashboardSourceIds(remapped), [])
  const diagnostic = await new DashboardDiagnostics(
    async () => {
      throw new Error('Static images must not query a source')
    },
    async () => ({
      variables: [],
      values: {},
      selections: {},
      errors: {}
    })
  ).check(remapped)
  assert.equal(diagnostic.panels[0]!.status, 'ready')
})

test('switching visualizations removes inactive image settings and static query formatting', () => {
  const options = {
    ...defaultPanelOptions(),
    imageSource: 'invalid image URL',
    text: 'Notes',
    min: 10,
    max: 1
  }
  assert.equal(optionsForVisualization('line', options).imageSource, undefined)
  assert.equal(optionsForVisualization('text', options).imageSource, undefined)
  assert.equal(optionsForVisualization('text', options).text, 'Notes')
  assert.equal(optionsForVisualization('image', options).min, undefined)
  assert.equal(optionsForVisualization('image', options).imageSource, options.imageSource)
})
