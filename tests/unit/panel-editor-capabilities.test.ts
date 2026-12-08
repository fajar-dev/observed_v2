import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { defaultPanelOptions, panelSchema, visualizations } from '#shared/domain/panel'
import {
  visualizationCapabilities,
  visualizationUsesRange,
  visualizationUsesColors
} from '~~/app/features/panels/domain/visualization-capabilities'
import {
  optionsForVisualization,
  panelFieldNames,
  unitItems
} from '~~/app/features/panels/utils/panel-options'
import { transformResults } from '~~/app/features/queries/domain/time-series'
import { DashboardJsonImporter } from '~~/server/features/dashboards/infrastructure/dashboard-json-importer'

const rows = [
  {
    _time: '2026-12-07T00:00:00Z',
    _measurement: 'structure',
    _field: 'strain',
    _value: 180,
    device: 'SG-01',
    result: '_result',
    table: 0
  },
  {
    _time: '2026-12-07T00:00:00Z',
    _measurement: 'structure',
    _field: 'temperature',
    _value: 28,
    device: 'T-01',
    result: '_result',
    table: 1
  }
]
const columns = Object.keys(rows[0]!)

test('editor capabilities distinguish time charts, summaries, tables and static content without pie', () => {
  assert.ok(!visualizations.includes('pie' as never))

  for (const type of visualizations) {
    const support = visualizationCapabilities(type)
    assert.equal(support.queries, type !== 'text' && type !== 'image')
    assert.equal(support.axes, ['line', 'area', 'bar'].includes(type))
    assert.equal(support.calculation, ['stat', 'gauge', 'bargauge', 'sensor-map'].includes(type))
    assert.equal(support.lines, type === 'line' || type === 'area')
  }

  assert.equal(visualizationUsesRange('stat', defaultPanelOptions()), false)
  assert.equal(visualizationUsesRange('gauge', defaultPanelOptions()), true)
  assert.equal(
    visualizationUsesRange('stat', {
      ...defaultPanelOptions(),
      colorMode: 'thresholds',
      thresholdMode: 'percentage'
    }),
    true
  )
  assert.equal(visualizationUsesColors('table', defaultPanelOptions()), false)
  assert.equal(
    visualizationUsesColors('table', {
      ...defaultPanelOptions(),
      tableCellMode: 'color-text'
    }),
    true
  )
})

test('Influx field discovery uses actual sensor fields for charts and real returned columns for tables', () => {
  const settings = defaultPanelOptions()
  assert.deepEqual(panelFieldNames(columns, rows, settings, 'line'), ['strain', 'temperature'])
  assert.deepEqual(panelFieldNames(columns, rows, settings, 'table'), columns)
  assert.deepEqual(
    panelFieldNames(
      ['time', 'displacement', 'host'],
      [
        {
          time: rows[0]!._time,
          displacement: 1.4,
          host: 'LDM-01'
        }
      ],
      settings,
      'line'
    ),
    ['displacement']
  )
  assert.deepEqual(
    panelFieldNames(
      columns,
      rows,
      {
        ...settings,
        fieldOptions: { saved_sensor: { decimals: 3 } }
      },
      'gauge'
    ),
    ['strain', 'temperature', 'saved_sensor']
  )
})

test('hiding an Influx field removes its long-format rows without modifying the source results', () => {
  const result = {
    columns,
    rows,
    duration: 1,
    truncated: false
  }
  const transformed = transformResults([result], {
    ...defaultPanelOptions(),
    hiddenFields: ['strain']
  })
  assert.deepEqual(
    transformed[0]!.rows.map(row => row._field),
    ['temperature']
  )
  assert.equal(result.rows.length, 2)
  assert.equal(transformed[0]!.rows[0]!.device, 'T-01')
})

test('preview and persistence retain supported settings and discard irrelevant hidden controls', () => {
  const input = {
    ...defaultPanelOptions(),
    min: 100,
    max: 50,
    imageSource: 'https://example.test/structure.png',
    text: 'Notes',
    axisLabel: 'mm',
    statColorMode: 'background' as const,
    tableCellMode: 'gauge' as const,
    lineInterpolation: 'stepAfter' as const,
    fieldOptions: {
      strain: {
        width: 160,
        align: 'right' as const,
        decimals: 3,
        displayName: 'Deck strain'
      }
    }
  }
  const metric = optionsForVisualization('stat', input)
  assert.equal(metric.min, undefined)
  assert.equal(metric.max, undefined)
  assert.equal(metric.axisLabel, undefined)
  assert.equal(metric.imageSource, undefined)
  assert.equal(metric.tableCellMode, undefined)
  assert.equal(metric.statColorMode, 'background')
  assert.deepEqual(metric.fieldOptions!.strain, {
    decimals: 3,
    displayName: 'Deck strain'
  })
  assert.equal(input.fieldOptions.strain.width, 160)
  const table = optionsForVisualization('table', input)
  assert.equal(table.statColorMode, undefined)
  assert.equal(table.lineInterpolation, undefined)
  assert.equal(table.fieldOptions!.strain!.width, 160)
})

test('the unit selector focuses on SHMS quantities and keeps scaling explicit', () => {
  const units = unitItems.map(item => item.value)

  for (const unit of [
    'suffix:mm',
    'suffix:µε',
    'suffix:g',
    'suffix:Gal',
    'suffix:m/s²',
    'celsius',
    'hertz',
    'suffix:°',
    'suffix:kN',
    'suffix:MPa'
  ]) {
    assert.ok(units.includes(unit))
  }

  for (const unit of ['bytes', 'bytesPerSecond', 'requests', 'bps', 'watt']) {
    assert.ok(!units.includes(unit))
  }
})

test('native pie exports import as bar panels with an explicit warning and unchanged query and geometry', () => {
  const panel = {
    id: randomUUID(),
    title: 'Sensor comparison',
    type: 'pie',
    span: 6,
    x: 2,
    y: 3,
    height: 5,
    dataSourceId: null,
    query: 'SELECT last(displacement) FROM sensors',
    additionalQueries: [],
    options: defaultPanelOptions()
  }
  const document = {
    name: 'Structure A',
    description: '',
    range: '1h',
    refresh: 0,
    panels: [panel]
  }
  const result = new DashboardJsonImporter().convert(document, null)
  assert.equal(result.dashboard.panels[0]!.type, 'bar')
  assert.equal(result.dashboard.panels[0]!.query, panel.query)
  assert.equal(result.dashboard.panels[0]!.span, panel.span)
  assert.equal(result.dashboard.panels[0]!.x, panel.x)
  assert.equal(result.dashboard.panels[0]!.height, panel.height)
  assert.match(result.warnings[0]!, /converted to bar/)
  assert.equal(panel.type, 'pie')
  assert.equal(panelSchema.safeParse(panel).success, false)
})
