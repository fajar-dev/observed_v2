import type { PanelOptions } from '#shared/domain/panel'
import type { TimeSeries } from '~/features/queries/domain/time-series'

export interface ChartDatum {
  base: number
  top: number
}
export const seriesKey = (series: TimeSeries) => series.id ?? series.label

export function numericDomain(
  rows: ChartDatum[],
  settings: PanelOptions,
  includeZero = false
): [number, number] {
  let lower = Infinity
  let upper = -Infinity

  for (const row of rows) {
    lower = Math.min(lower, row.top, settings.stacking === 'normal' ? row.base : row.top)
    upper = Math.max(upper, row.top, settings.stacking === 'normal' ? row.base : row.top)
  }

  if (!Number.isFinite(lower)) {
    return [settings.min ?? 0, settings.max ?? 1]
  }

  const min =
    settings.min
    ?? (includeZero
      || ['percent', 'percentRatio'].includes(settings.unit)
      || settings.stacking === 'normal'
      ? Math.min(0, lower)
      : lower)

  if (includeZero) {
    upper = Math.max(0, upper)
  }

  const padding = (upper - min || Math.max(1, Math.abs(upper))) * 0.05

  return [min, Math.max(min + Number.EPSILON, settings.max ?? upper + padding)]
}

/** Resolve signed stack height at a sample's actual timestamp, including fields hidden from tooltips. */
export function chartStackValue(
  series: TimeSeries[],
  index: number,
  x: number,
  options: PanelOptions
) {
  const secondary = (item: TimeSeries) =>
    !!item.field && !!options.rightAxisFields?.includes(item.field)
  const sample = (item: TimeSeries) => {
    let low = 0
    let high = item.points.length

    while (low < high) {
      const middle = Math.floor((low + high) / 2)

      if (item.points[middle]!.x <= x) {
        low = middle + 1
      } else {
        high = middle
      }
    }

    const point = item.points[low - 1]

    return point?.x === x ? point.y : 0
  }

  const current = series[index]

  if (!current) {
    return 0
  }

  const value = sample(current)
  let total = 0
  const negative = value < 0

  for (const item of series.slice(0, index + 1)) {
    const reading = sample(item)
    const readingNegative = reading < 0

    if (secondary(item) === secondary(current) && readingNegative === negative) {
      total += reading
    }
  }

  return total
}
