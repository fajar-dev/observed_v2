import { thresholdRulesSchema, thresholdSettingsSchema, thresholdDisplaySchema } from './threshold'
import { z } from 'zod'
import { mapViewportSchema, mapTileUrlSchema } from './sensor-map'
import { surfaceSchema, sensorMarkerSchema } from './dashboard-design'
import { name, queryText } from './common'
import { languages } from './data-source'
import { panelImageSourceSchema } from './panel-image'
import { valueMappingsSchema } from './value-mapping'

export const visualizations = [
  'line',
  'area',
  'bar',
  'stat',
  'gauge',
  'bargauge',
  'table',
  'text',
  'image',
  'sensor-map'
] as const

export const fieldAppearanceSchema = z
  .object({
    valueMappings: valueMappingsSchema.optional(),
    thresholdOverride: thresholdSettingsSchema.optional(),
    color: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/)
      .optional(),
    unit: z.string().max(80).optional(),
    decimals: z.number().int().min(0).max(8).optional(),
    displayName: z.string().max(500).optional(),
    width: z.number().min(30).max(3000).optional(),
    align: z.enum(['auto', 'left', 'center', 'right']).optional(),
    cellMode: z.enum(['auto', 'color-text', 'color-background', 'gauge']).optional(),
    hideLegend: z.boolean().optional(),
    hideTooltip: z.boolean().optional(),
    hideViz: z.boolean().optional(),
    min: z.number().finite().optional(),
    max: z.number().finite().optional()
  })
  .refine(value => value.min === undefined || value.max === undefined || value.min < value.max, {
    path: ['max'],
    message: 'Maximum must be greater than minimum.'
  })

export const panelOptionsSchema = z
  .object({
    surface: surfaceSchema.optional(),
    showGrid: z.boolean().optional(),
    showAxes: z.boolean().optional(),
    showPoints: z.boolean().optional(),
    strokeStyle: z.enum(['solid', 'dashed', 'dotted']).optional(),
    barRadius: z.number().min(0).max(20).optional(),
    gaugeStyle: z.enum(['arc', 'ring', 'segmented', 'dial']).optional(),
    gaugeThickness: z.enum(['thin', 'normal', 'bold']).optional(),
    barGaugeStyle: z.enum(['solid', 'gradient', 'segments']).optional(),
    statLayout: z.enum(['center', 'left', 'inline']).optional(),
    tableStriped: z.boolean().optional(),
    textSize: z.enum(['sm', 'md', 'lg']).optional(),
    textAlign: z.enum(['left', 'center', 'right']).optional(),
    sensorMarkers: z
      .array(sensorMarkerSchema)
      .max(50)
      .refine(
        items => new Set(items.map(item => item.id)).size === items.length,
        'Sensor markers must have unique identifiers.'
      )
      .optional(),
    markerLabels: z.boolean().optional(),
    mapMode: z.enum(['image', 'openstreetmap']).optional(),
    mapViewport: mapViewportSchema.optional(),
    mapTileUrl: mapTileUrlSchema.optional(),
    mapTileCredit: z.string().trim().max(300).optional(),
    valueMappings: valueMappingsSchema.optional(),
    unit: z.string().trim().max(80).default('none'),
    decimals: z.number().int().min(0).max(8).default(2),
    min: z.number().finite().optional(),
    max: z.number().finite().optional(),
    color: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/)
      .default('#356f9f'),
    legend: z.boolean().default(true),
    legendPlacement: z.enum(['bottom', 'right']).optional(),
    legendMode: z.enum(['list', 'table']).optional(),
    legendCalculations: z
      .array(z.enum(['last', 'lastNotNull', 'mean', 'min', 'max', 'sum', 'count']))
      .max(7)
      .optional(),
    tooltipMode: z.enum(['single', 'multi']).optional(),
    legendWidth: z.number().min(100).max(600).optional(),
    colorMode: z.enum(['palette', 'fixed', 'thresholds']).optional(),
    palette: z
      .array(z.string().regex(/^#[0-9a-fA-F]{6}$/))
      .min(1)
      .max(30)
      .optional(),
    thresholdMode: z.enum(['absolute', 'percentage']).optional(),
    queryColors: z
      .record(z.string().regex(/^[0-9]$/), z.string().regex(/^#[0-9a-fA-F]{6}$/))
      .optional(),
    queryAliases: z.record(z.string().max(3), z.string().max(500)).optional(),
    fieldOptions: z.record(z.string().max(500), fieldAppearanceSchema).optional(),
    statGraphMode: z.enum(['area', 'none']).optional(),
    statColorMode: z.enum(['value', 'background', 'none']).optional(),
    statTextMode: z.enum(['auto', 'value', 'name', 'value_and_name', 'none']).optional(),
    tableShowHeader: z.boolean().optional(),
    tableCellHeight: z.enum(['sm', 'md', 'lg']).optional(),
    tableAlign: z.enum(['auto', 'left', 'center', 'right']).optional(),
    tableCellMode: z.enum(['auto', 'color-text', 'color-background', 'gauge']).optional(),
    lineInterpolation: z.enum(['linear', 'smooth', 'stepBefore', 'stepAfter']).optional(),
    stacking: z.enum(['none', 'normal']).optional(),
    axisLabel: z.string().max(120).optional(),
    rightAxisLabel: z.string().max(120).optional(),
    fill: z.number().min(0).max(100).default(15),
    pointSize: z.number().min(2).max(12).optional(),
    areaFill: z.enum(['solid', 'gradient']).optional(),
    barWidth: z.number().min(1).max(100).optional(),
    barShowValues: z.boolean().optional(),
    lineWidth: z.number().min(0).max(6).default(1),
    reducer: z.enum(['last', 'lastNotNull', 'mean', 'min', 'max', 'sum', 'count']).default('last'),
    thresholds: thresholdRulesSchema,
    thresholdDisplay: thresholdDisplaySchema.optional(),
    thresholdBaseColor: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/)
      .optional(),
    thresholdLineStyle: z.enum(['solid', 'dashed', 'dotted']).optional(),
    thresholdShowLabels: z.boolean().optional(),
    queryThresholds: z.record(z.string().regex(/^[0-9]$/), thresholdSettingsSchema).optional(),
    hiddenFields: z.array(z.string().max(200)).max(100).default([]),
    renameFields: z.record(z.string().max(200), z.string().max(200)).default({}),
    fieldOrder: z.array(z.string().max(200)).max(100).default([]),
    fieldUnits: z.record(z.string().max(200), z.string().max(40)).default({}),
    rightAxisFields: z.array(z.string().max(200)).max(50).default([]),
    displayName: z.string().max(500).optional(),
    imageSource: panelImageSourceSchema.optional(),
    imageAlt: z.string().max(500).optional(),
    imageFit: z.enum(['contain', 'cover']).optional(),
    text: z.string().max(10000).default('')
  })
  .refine(value => value.min === undefined || value.max === undefined || value.min < value.max, {
    path: ['max'],
    message: 'Maximum must be greater than minimum.'
  })
  .refine(
    value =>
      value.mapMode !== 'openstreetmap'
      || (value.sensorMarkers ?? []).every(
        marker => marker.latitude !== undefined && marker.longitude !== undefined
      ),
    {
      path: ['sensorMarkers'],
      message: 'Place every sensor marker on the map or enter its latitude and longitude.'
    }
  )

export const panelSchema = z.object({
  id: z.uuid(),
  title: name,
  type: z.enum(visualizations),
  span: z.number().int().min(1).max(24),
  dataSourceId: z.uuid().nullable(),
  dataSourceVariable: z.string().max(120).optional(),
  queryLanguage: z.enum(languages).optional(),
  query: z.string().max(25000),
  additionalQueries: z.array(queryText).max(9).default([]),
  note: z.string().max(1000).optional(),
  x: z.number().int().min(0).max(23).optional(),
  y: z.number().int().min(0).max(10000).optional(),
  height: z.number().int().min(2).max(100).optional(),
  sectionId: z.uuid().nullable().optional(),
  options: panelOptionsSchema.optional()
})

export type Panel = z.infer<typeof panelSchema>

export type PanelOptions = z.infer<typeof panelOptionsSchema>

export const visualizationCatalog = [
  {
    value: 'line',
    label: 'Time series',
    icon: 'i-lucide-chart-line',
    description: 'Trends over time'
  },
  {
    value: 'area',
    label: 'Area chart',
    icon: 'i-lucide-chart-area',
    description: 'Filled time series'
  },
  {
    value: 'bar',
    label: 'Bar chart',
    icon: 'i-lucide-chart-column',
    description: 'Compare values'
  },
  {
    value: 'stat',
    label: 'Metric',
    icon: 'i-lucide-hash',
    description: 'A value at a glance'
  },
  {
    value: 'gauge',
    label: 'Gauge',
    icon: 'i-lucide-gauge',
    description: 'Value within a range'
  },
  {
    value: 'bargauge',
    label: 'Bar gauge',
    icon: 'i-lucide-chart-bar',
    description: 'Compare values within a range'
  },
  {
    value: 'table',
    label: 'Table',
    icon: 'i-lucide-table-2',
    description: 'Inspect individual values'
  },
  {
    value: 'sensor-map',
    label: 'Sensor map',
    icon: 'i-lucide-map-pinned',
    description: 'Live readings on a structure photo or plan'
  },
  {
    value: 'image',
    label: 'Image',
    icon: 'i-lucide-image',
    description: 'Photos, diagrams, and plans'
  },
  {
    value: 'text',
    label: 'Text',
    icon: 'i-lucide-type',
    description: 'Notes and context'
  }
] as const

export function defaultPanelOptions(): PanelOptions {
  return panelOptionsSchema.parse({})
}

/** Static panels render saved content without querying a data source. */
export function panelUsesQueries(type: Panel['type']) {
  return type !== 'text' && type !== 'image'
}
