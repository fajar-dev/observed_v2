import type { TimeSeries } from '~/features/queries/domain/time-series'

/** Bound SVG work to screen resolution while keeping raw samples for calculations and tables. */
export function sampleChartSeries(
  series: TimeSeries[],
  width: number,
  bounds:
    | {
      min: number
      max: number
    }
    | undefined
): TimeSeries[] {
  if (!bounds || bounds.max <= bounds.min || !Number.isFinite(width) || width <= 0) {
    return series
  }

  const buckets = Math.max(1, Math.min(2048, Math.floor(width / 2)))
  const span = bounds.max - bounds.min

  return series.map((item) => {
    if (item.points.length <= buckets * 4) {
      return item
    }

    const selected = new Set<number>()
    let current = -1
    let first = 0
    let last = 0
    let minimum = 0
    let maximum = 0

    function retain() {
      selected.add(first)
      selected.add(minimum)
      selected.add(maximum)
      selected.add(last)
    }

    item.points.forEach((point, index) => {
      const bucket = Math.max(
        0,
        Math.min(buckets - 1, Math.floor(((point.x - bounds.min) / span) * buckets))
      )

      if (bucket !== current) {
        if (current !== -1) {
          retain()
        }

        current = bucket
        first = minimum = maximum = index
      }

      last = index

      if (point.y < item.points[minimum]!.y) {
        minimum = index
      }

      if (point.y > item.points[maximum]!.y) {
        maximum = index
      }
    })
    retain()

    return {
      ...item,
      points: [...selected]
        .sort((first, second) => first - second)
        .map(index => item.points[index]!)
    }
  })
}
