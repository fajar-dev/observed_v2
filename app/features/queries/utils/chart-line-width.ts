import type { TimeSeries } from '~/features/queries/domain/time-series'

/** Thin crowded strokes without dropping samples or changing the saved width preference. */
export function chartLineWidth(
  series: TimeSeries[],
  requested: number,
  width: number,
  bounds:
    | {
      min: number
      max: number
    }
    | undefined
) {
  if (!bounds || bounds.max <= bounds.min || width <= 0 || requested <= 0.75) {
    return requested
  }

  const crowded = series.some((item) => {
    if (item.points.length < 3) {
      return false
    }

    const first = item.points[0]!
    const last = item.points[item.points.length - 1]!
    const occupiedWidth = (width * (last.x - first.x)) / (bounds.max - bounds.min)

    return occupiedWidth / (item.points.length - 1) < 1.5
  })

  return crowded ? Math.min(requested, 0.75) : requested
}
