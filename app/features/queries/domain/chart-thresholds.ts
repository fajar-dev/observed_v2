import { fieldAppearance } from './field-appearance'
import type { PanelOptions } from '#shared/domain/panel'
import { thresholdRuleBands } from '#shared/utils/threshold-rules'
import type { ThresholdBand } from '#shared/utils/threshold-rules'
import {
  seriesMetricOptions,
  queryThresholdOptions,
  chartThresholdDisplay
} from './threshold-settings'

/** Disjoint operator bands shared by line, area and bar drawings. */
export function chartThresholdBands(
  field: string | undefined,
  options: PanelOptions,
  queryIndex?: number
): ThresholdBand[] {
  const scoped = queryThresholdOptions(options, queryIndex)
  const settings = {
    ...seriesMetricOptions(
      {
        field,
        queryIndex
      },
      options
    ),
    colorMode: 'thresholds'
  }

  if (!settings.thresholds.length) {
    return []
  }

  const min = settings.min ?? 0
  const max = settings.max ?? (settings.unit === 'percentRatio' ? 1 : 100)
  const thresholds = settings.thresholds.map(item => ({
    ...item,
    value:
      settings.thresholdMode === 'percentage'
        ? min + (item.value / 100) * (max - min || 1)
        : item.value
  }))

  return thresholdRuleBands(
    thresholds,
    fieldAppearance(field, options).thresholdOverride?.color
    ?? (queryIndex === undefined
      ? undefined
      : options.queryThresholds?.[String(queryIndex)]?.color)
    ?? options.thresholdBaseColor
    ?? scoped.color
  )
}

/** ECharts needs finite boundary stops even for one threshold between two open-ended bands. */
export function chartThresholdPieces(bands: ThresholdBand[]): ThresholdBand[] {
  const boundaries = [
    ...new Set(
      bands.flatMap(band =>
        [band.gt, band.gte, band.lt, band.lte, band.value].filter(
          (value): value is number => value !== undefined
        )
      )
    )
  ]

  if (!boundaries.length) {
    return []
  }

  const intervals = bands
    .filter(band => band.value === undefined)
    .map(band => ({
      ...(band.gt === undefined && band.gte === undefined ? {} : { gt: band.gt ?? band.gte }),
      ...(band.lt === undefined && band.lte === undefined ? {} : { lt: band.lt ?? band.lte }),
      color: band.color
    }))
  const points = boundaries.map(value => ({
    value,
    color: bands.find(
      band =>
        (band.value === undefined || band.value === value)
        && (band.gt === undefined || value > band.gt)
        && (band.gte === undefined || value >= band.gte)
        && (band.lt === undefined || value < band.lt)
        && (band.lte === undefined || value <= band.lte)
    )!.color
  }))

  return [...intervals, ...points]
}

export function chartThresholdRules(
  field: string | undefined,
  options: PanelOptions,
  queryIndex?: number
) {
  const settings = seriesMetricOptions(
    {
      field,
      queryIndex
    },
    options
  )
  const min = settings.min ?? 0
  const max = settings.max ?? (settings.unit === 'percentRatio' ? 1 : 100)

  return settings.thresholds
    .filter(rule => Number.isFinite(rule.value))
    .map(rule => ({
      ...rule,
      value:
        settings.thresholdMode === 'percentage'
          ? min + (rule.value / 100) * (max - min || 1)
          : rule.value
    }))
}

export function seriesThresholdDisplay(
  type: 'line' | 'area' | 'bar',
  options: PanelOptions,
  queryIndex?: number,
  field?: string
) {
  return chartThresholdDisplay(
    type,
    seriesMetricOptions(
      {
        field,
        queryIndex
      },
      options
    )
  )
}
