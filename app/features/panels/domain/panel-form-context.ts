import type { Panel, PanelOptions } from '#shared/domain/panel'
import { visualizationCapabilities, visualizationUsesColors } from './visualization-capabilities'

/** Unknown query results must not be treated as proof that a query returns one sensor. */
export function panelFormContext(type: Panel['type'], options: PanelOptions, seriesCount?: number) {
  const capabilities = visualizationCapabilities(type)
  const multiple = seriesCount === undefined || seriesCount > 1

  return {
    stacking: capabilities.axes && (multiple || options.stacking === 'normal'),
    tooltipMode: capabilities.axes && multiple,
    axisLabels: capabilities.axes && options.showAxes !== false,
    grid: capabilities.axes && options.showAxes !== false,
    colors:
      visualizationUsesColors(type, options)
      && (type !== 'stat' || options.statColorMode !== 'none' || options.statGraphMode === 'area'),
    mappingColors: capabilities.table
      ? visualizationUsesColors(type, options)
      : capabilities.gauge || (capabilities.metric && options.statColorMode !== 'none')
  }
}
