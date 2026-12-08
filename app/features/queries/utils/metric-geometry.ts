import type { PanelOptions } from '#shared/domain/panel'
import type { TimeSeries } from '~/features/queries/domain/time-series'
import { metricPercentage } from '~/features/queries/domain/metric-format'
import { timeSeriesBounds } from '~/features/queries/domain/time-series'
import { sampleChartSeries } from './chart-sampling'

/** Gauge geometry always stays within its track, including missing/non-finite samples. */
export function gaugePercent(value: unknown, options: PanelOptions) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 0
  }

  return Math.max(0, Math.min(100, metricPercentage(value, options)))
}

/** Preserve elapsed-time spacing and extrema while bounding sparkline SVG geometry. */
export function sparklinePoints(series: TimeSeries) {
  const bounds = timeSeriesBounds([series])
  const points = sampleChartSeries([series], 200, bounds)[0]!.points

  if (!points.length || !bounds) {
    return ''
  }

  let min = Infinity
  let max = -Infinity

  for (const point of points) {
    min = Math.min(min, point.y)
    max = Math.max(max, point.y)
  }

  return points
    .map(
      point =>
        `${((point.x - bounds.min) / (bounds.max - bounds.min || 1)) * 100},${90 - ((point.y - min) / (max - min || 1)) * 70}`
    )
    .join(' ')
}
