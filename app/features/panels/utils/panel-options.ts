import { defaultPanelOptions } from '#shared/domain/panel'
import type { Panel, PanelOptions } from '#shared/domain/panel'
import {
  visualizationCapabilities,
  visualizationUsesRange
} from '../domain/visualization-capabilities'
import {
  toTimeSeries,
  toValueSeries,
  toSensorMapSeries
} from '~/features/queries/domain/time-series'

export const calculationItems = [
  {
    label: 'Latest value',
    value: 'last'
  },
  {
    label: 'Latest non-null value',
    value: 'lastNotNull'
  },
  {
    label: 'Average',
    value: 'mean'
  },
  {
    label: 'Minimum',
    value: 'min'
  },
  {
    label: 'Maximum',
    value: 'max'
  },
  {
    label: 'Total',
    value: 'sum'
  },
  {
    label: 'Count',
    value: 'count'
  }
] satisfies {
  label: string
  value: PanelOptions['reducer']
}[]

export const unitItems = [
  {
    label: 'No unit',
    value: 'none'
  },
  {
    label: 'Displacement (mm)',
    value: 'suffix:mm'
  },
  {
    label: 'Distance (m)',
    value: 'suffix:m'
  },
  {
    label: 'Strain (µε)',
    value: 'suffix:µε'
  },
  {
    label: 'Acceleration (g)',
    value: 'suffix:g'
  },
  {
    label: 'Acceleration (Gal)',
    value: 'suffix:Gal'
  },
  {
    label: 'Acceleration (m/s²)',
    value: 'suffix:m/s²'
  },
  {
    label: 'Vibration velocity (mm/s)',
    value: 'suffix:mm/s'
  },
  {
    label: 'Frequency (Hz)',
    value: 'hertz'
  },
  {
    label: 'Temperature (°C)',
    value: 'celsius'
  },
  {
    label: 'Inclination (°)',
    value: 'suffix:°'
  },
  {
    label: 'Force (kN)',
    value: 'suffix:kN'
  },
  {
    label: 'Stress (MPa)',
    value: 'suffix:MPa'
  },
  {
    label: 'Percentage (0–100)',
    value: 'percent'
  },
  {
    label: 'Ratio (0–1)',
    value: 'percentRatio'
  },
  {
    label: 'Custom unit',
    value: '@custom'
  }
]

export function panelFieldNames(
  columns: string[],
  rows: Record<string, unknown>[],
  options: PanelOptions,
  type: Panel['type'] = 'table'
): string[] {
  const metadata = new Set([
    '_time',
    'time',
    '_field',
    '_measurement',
    '_start',
    '_stop',
    'result',
    'table'
  ])
  const result = [
    {
      columns,
      rows,
      duration: 0,
      truncated: false
    }
  ] as import('#shared/domain/query').QueryResponse[]
  const discovered =
    type === 'table'
      ? columns
      : (visualizationCapabilities(type).axes
          ? toTimeSeries(result)
          : type === 'sensor-map'
            ? toSensorMapSeries(result, options)
            : toValueSeries(result, options)
        ).flatMap(series => (series.field ? [series.field] : []))

  return [
    ...new Set([
      ...discovered,
      ...Object.keys(options.fieldOptions ?? {}),
      ...Object.keys(options.renameFields)
    ])
  ].filter(name => !!name && (type === 'table' || !metadata.has(name)))
}

/** Keep query labels and colors attached to their query when list indices change. */
export function reindexQueryOptions<T>(
  values: Record<string, T> | undefined,
  retainedIndices: number[]
) {
  if (!values) {
    return undefined
  }

  return Object.fromEntries(
    retainedIndices.flatMap((original, index) =>
      values[String(original)] === undefined ? [] : [[String(index), values[String(original)]!]]
    )
  )
}

/** Persist only the settings used by the selected visualization. */
export function optionsForVisualization(type: Panel['type'], options: PanelOptions): PanelOptions {
  if (type === 'image') {
    return {
      ...defaultPanelOptions(),
      imageSource: options.imageSource,
      imageAlt: options.imageAlt,
      imageFit: options.imageFit,
      surface: options.surface
    }
  }

  if (type === 'text') {
    return {
      ...defaultPanelOptions(),
      text: options.text,
      textSize: options.textSize,
      textAlign: options.textAlign,
      surface: options.surface
    }
  }

  const capabilities = visualizationCapabilities(type)
  const result: PanelOptions = {
    ...options,
    imageSource: type === 'sensor-map' ? options.imageSource : undefined,
    imageAlt: type === 'sensor-map' ? options.imageAlt : undefined,
    imageFit: type === 'sensor-map' ? 'contain' : undefined,
    text: ''
  }
  const remove = (...keys: (keyof PanelOptions)[]) => {
    for (const key of keys) {
      Reflect.deleteProperty(result, key)
    }
  }

  if (type !== 'sensor-map') {
    remove('sensorMarkers', 'markerLabels', 'mapMode', 'mapViewport', 'mapTileUrl', 'mapTileCredit')
  }

  if (type !== 'gauge') {
    remove('gaugeStyle', 'gaugeThickness')
  }

  if (type !== 'bargauge') {
    remove('barGaugeStyle')
  }

  if (!capabilities.axes) {
    remove('showGrid', 'showAxes', 'showPoints', 'strokeStyle', 'barRadius')
  }

  if (!capabilities.metric) {
    remove('statLayout')
  }

  if (!capabilities.legend) {
    remove('legendPlacement', 'legendMode', 'legendCalculations', 'legendWidth', 'palette')
  }

  if (!capabilities.axes) {
    remove('thresholdDisplay', 'thresholdLineStyle', 'thresholdShowLabels', 'thresholdBaseColor')
  }

  if (!capabilities.axes) {
    remove(
      'tooltipMode',
      'stacking',
      'axisLabel',
      'rightAxisLabel',
      'rightAxisFields',
      'queryColors'
    )
  }

  if (!capabilities.lines) {
    remove('lineInterpolation', 'pointSize')
  }

  if (!capabilities.fill) {
    remove('areaFill')
  }

  if (type !== 'bar') {
    remove('barWidth', 'barShowValues')
  }

  if (!capabilities.metric) {
    remove('statGraphMode', 'statColorMode', 'statTextMode')
  }

  if (!capabilities.table) {
    remove('tableShowHeader', 'tableCellHeight', 'tableAlign', 'tableCellMode', 'tableStriped')
  }

  if (!visualizationUsesRange(type, options)) {
    remove('min', 'max')
  }

  if (!capabilities.legend && result.colorMode === 'palette') {
    result.colorMode = 'thresholds'
  }

  result.fieldOptions = Object.fromEntries(
    Object.entries(options.fieldOptions ?? {}).map(([name, field]) => {
      const appearance = { ...field }

      if (!capabilities.table) {
        delete appearance.width
        delete appearance.align
        delete appearance.cellMode
      }

      if (
        (!visualizationUsesRange(type, options)
          && appearance.thresholdOverride?.thresholdMode !== 'percentage')
        || (capabilities.axes
          && !options.rightAxisFields.includes(name)
          && options.thresholdMode !== 'percentage'
          && appearance.thresholdOverride?.thresholdMode !== 'percentage')
      ) {
        delete appearance.min
        delete appearance.max
      }

      if (!capabilities.legend) {
        delete appearance.hideLegend
      }

      if (!capabilities.axes) {
        delete appearance.hideTooltip
      }

      return [name, appearance]
    })
  )

  return {
    ...defaultPanelOptions(),
    ...result
  }
}

/** User-facing validation keeps query, field and marker scope without exposing raw schema paths. */
export function panelValidationMessage(
  issues: readonly {
    path: PropertyKey[]
    message: string
  }[]
): string {
  return issues
    .map((issue) => {
      const field =
        issue.path[0] === 'options' && issue.path[1] === 'fieldOptions' ? issue.path[2] : undefined

      if (issue.path[0] === 'options' && issue.path[1] === 'queryThresholds') {
        return `Query ${String.fromCharCode(65 + Number(issue.path[2]))} · ${issue.message}`
      }

      if (issue.path[0] === 'options' && issue.path[1] === 'sensorMarkers') {
        return `Marker ${Number(issue.path[2]) + 1} · ${issue.message}`
      }

      return field === undefined ? issue.message : `${String(field)} · ${issue.message}`
    })
    .join(' · ')
}
