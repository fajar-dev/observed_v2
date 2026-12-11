import type { PanelOptions } from '#shared/domain/panel'
import type { ThresholdSettings } from '#shared/domain/threshold'
import { dictionaryValue, fieldMetricOptions, fieldAppearance } from './field-appearance'

export function applyThresholdSettings(
  options: PanelOptions,
  settings?: ThresholdSettings
): PanelOptions {
  return settings
    ? {
        ...options,
        ...Object.fromEntries(Object.entries(settings).filter(([, value]) => value !== undefined))
      }
    : options
}

export function queryThresholdOptions(options: PanelOptions, queryIndex?: number): PanelOptions {
  return applyThresholdSettings(
    options,
    queryIndex === undefined
      ? undefined
      : dictionaryValue(options.queryThresholds, String(queryIndex))
  )
}

export function seriesMetricOptions(
  series:
    | {
      field?: string
      queryIndex?: number
    }
    | undefined,
  options: PanelOptions,
  override?: ThresholdSettings
) {
  const query = queryThresholdOptions(options, series?.queryIndex)
  const field = fieldMetricOptions(series?.field, query)

  // Explicit query rules take precedence over dormant imported field colors.
  if (query !== options && !fieldAppearance(series?.field, query).thresholdOverride) {
    field.color = query.color
    field.colorMode = query.colorMode
  }

  return applyThresholdSettings(field, override)
}

export function newThresholdSettings(options: PanelOptions): ThresholdSettings {
  return {
    color: options.thresholdBaseColor ?? options.color,
    colorMode: options.colorMode === 'fixed' ? 'fixed' : 'thresholds',
    thresholdMode: options.thresholdMode ?? 'absolute',
    thresholds: options.thresholds.map(rule => ({ ...rule })),
    min: options.min,
    max: options.max,
    thresholdDisplay: options.thresholdDisplay,
    thresholdLineStyle: options.thresholdLineStyle,
    thresholdShowLabels: options.thresholdShowLabels
  }
}

export function chartThresholdDisplay(type: 'line' | 'area' | 'bar', options: PanelOptions) {
  return (
    options.thresholdDisplay
    ?? (options.colorMode === 'thresholds' ? (type === 'bar' ? 'segments' : 'lines') : 'off')
  )
}
