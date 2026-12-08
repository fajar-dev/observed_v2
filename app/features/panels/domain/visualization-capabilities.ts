import type { Panel, PanelOptions } from '#shared/domain/panel'
import { panelUsesQueries } from '#shared/domain/panel'

export function visualizationCapabilities(type: Panel['type']) {
  const axes = type === 'line' || type === 'area' || type === 'bar'

  return {
    queries: panelUsesQueries(type),
    axes,
    lines: type === 'line' || type === 'area',
    fill: type === 'area',
    legend: axes,
    calculation: ['stat', 'gauge', 'bargauge', 'sensor-map'].includes(type),
    gauge: type === 'gauge' || type === 'bargauge',
    metric: type === 'stat',
    table: type === 'table'
  }
}

export function visualizationUsesRange(type: Panel['type'], options: PanelOptions) {
  const capabilities = visualizationCapabilities(type)

  return (
    capabilities.axes
    || capabilities.gauge
    || (options.colorMode === 'thresholds' && options.thresholdMode === 'percentage')
    || (capabilities.table
      && (options.tableCellMode === 'gauge'
        || Object.values(options.fieldOptions ?? {}).some(field => field.cellMode === 'gauge')))
  )
}

export function visualizationUsesColors(type: Panel['type'], options: PanelOptions) {
  return (
    visualizationCapabilities(type).queries
    && (type !== 'table'
      || ['color-text', 'color-background', 'gauge'].includes(options.tableCellMode ?? 'auto')
      || Object.values(options.fieldOptions ?? {}).some(field =>
        ['color-text', 'color-background', 'gauge'].includes(field.cellMode ?? 'auto')
      ))
  )
}
