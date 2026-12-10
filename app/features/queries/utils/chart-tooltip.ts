import type { PanelOptions } from '#shared/domain/panel'
import type { TimeSeries } from '../domain/time-series'
import { fieldAppearance } from '../domain/field-appearance'

export interface ChartTooltipReading {
  series: TimeSeries
  value: number
  timestamp?: number
}

/** Missing readings stay absent; item tooltips use the category name when no axis value exists. */
export function chartTooltipReadings(
  input: unknown,
  series: TimeSeries[],
  options: PanelOptions
): ChartTooltipReading[] {
  return (Array.isArray(input) ? input : [input]).flatMap((candidate) => {
    if (!candidate || typeof candidate !== 'object') {
      return []
    }

    const row = candidate as {
      seriesIndex?: unknown
      value?: unknown
      axisValue?: unknown
      name?: unknown
    }

    if (typeof row.seriesIndex !== 'number' || !Number.isInteger(row.seriesIndex)) {
      return []
    }

    const item = series[row.seriesIndex]

    if (!item || fieldAppearance(item.field, options).hideTooltip) {
      return []
    }

    const value = Array.isArray(row.value) ? row.value[1] : row.value

    if (typeof value !== 'number' || !Number.isFinite(value)) {
      return []
    }

    const time = Array.isArray(row.value) ? row.value[0] : (row.axisValue ?? row.name)
    const timestamp =
      typeof time === 'number' ? time : typeof time === 'string' && time.trim() ? Number(time) : NaN

    return [
      {
        series: item,
        value,
        timestamp: Number.isFinite(timestamp) ? timestamp : undefined
      }
    ]
  })
}
