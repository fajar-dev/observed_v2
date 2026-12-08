import { formatDateTime } from '~/shared/utils/date-time'
import {
  areaY, barY, defineChart, group, lineY
} from '@tanstack/charts'
import { scaleLinear } from '@tanstack/charts/scales/linear'
import { scaleBand } from '@tanstack/charts/scales/band'
import { scaleOrdinal } from '@tanstack/charts/scales/ordinal'
import { decorative } from '@tanstack/charts/mark/decorative'
import { stepCurve } from './chart-curves'
import { sampleChartSeries } from './chart-sampling'
import { chartLineWidth } from './chart-line-width'
import { chartCurves } from '@nuxt/ui/utils/chart'
import type { PanelOptions } from '#shared/domain/panel'
import type { QueryResponse } from '#shared/domain/query'
import type { TimeSeries } from '~/features/queries/domain/time-series'
import { fieldMetricOptions } from '~/features/queries/domain/field-appearance'
import { formatAxisMetric } from '~/features/queries/domain/metric-format'
import { seriesColor, timeSeriesBounds } from '~/features/queries/domain/time-series'

export interface ChartDatum {
  x: number
  value: number
  base: number
  top: number
  series: string
  label: string
  field?: string
  secondary: boolean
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

export function buildChartDefinition(
  series: TimeSeries[],
  type: 'line' | 'area' | 'bar',
  settings: PanelOptions,
  hasTime: boolean,
  timeRange: QueryResponse['timeRange'],
  dimensions: {
    width: number
    height: number
  },
  seriesColors?: string[]
) {
  const bounds = timeSeriesBounds(series, timeRange)
  const plotted =
    type === 'bar' || settings.stacking === 'normal'
      ? series
      : sampleChartSeries(series, dimensions.width, bounds)
  const totals = new Map<string, number>()
  const rows: ChartDatum[] = plotted.flatMap(item =>
    item.points.map((point) => {
      const secondary = !!item.field && !!settings.rightAxisFields?.includes(item.field)
      const key = `${secondary}:${point.x}:${point.y < 0}`
      const base = settings.stacking === 'normal' ? (totals.get(key) ?? 0) : 0
      const top = base + point.y
      totals.set(key, top)

      return {
        x: point.x,
        value: point.y,
        base,
        top,
        series: seriesKey(item),
        label: item.label,
        field: item.field,
        secondary
      }
    })
  )
  const primaryRows = rows.filter(row => !row.secondary)
  const secondaryRows = rows.filter(row => row.secondary)
  const colors = scaleOrdinal<string, string>()
    .domain(series.map(seriesKey))
    .range(series.map((item, index) => seriesColors?.[index] ?? seriesColor(item, index, settings)))
  const curve =
    settings.lineInterpolation === 'smooth'
      ? chartCurves.monotone
      : settings.lineInterpolation === 'stepBefore' || settings.lineInterpolation === 'stepAfter'
        ? stepCurve(settings.lineInterpolation)
        : undefined
  const marks = [false, true].flatMap((secondary) => {
    const data = secondary ? secondaryRows : primaryRows

    if (!data.length) {
      return []
    }

    const channels = {
      x: 'x' as const,
      y: 'top' as const,
      z: 'series' as const,
      color: 'series' as const,
      yScale: secondary ? ('secondary' as const) : ('y' as const)
    }

    if (type === 'bar') {
      return [
        barY(data, {
          ...channels,
          ...(settings.stacking === 'normal'
            ? {
                y1: 'base' as const,
                y2: 'top' as const
              }
            : { layout: group({ padding: 0.1 }) }),
          inset: 0,
          radius: settings.barRadius ?? 2
        })
      ]
    }

    const line = lineY(data, {
      ...channels,
      curve,
      strokeWidth: chartLineWidth(series, settings.lineWidth, dimensions.width, bounds),
      strokeDasharray:
        settings.strokeStyle === 'dashed'
          ? '8 5'
          : settings.strokeStyle === 'dotted'
            ? '2 4'
            : undefined,
      points: settings.showPoints ?? data.length === 1
    })

    return type === 'area'
      ? [
          decorative(
            areaY(data, {
              ...channels,
              y1: 'base',
              y2: 'top',
              curve,
              fillOpacity: settings.fill / 100
            })
          ),
          line
        ]
      : [line]
  })
  const xValues = [...new Set(rows.map(row => row.x))].sort((a, b) => a - b)
  const tickCount = Math.max(2, Math.min(6, Math.floor(dimensions.width / 120)))
  const bandTicks = Array.from(
    { length: Math.min(tickCount, xValues.length) },
    (_item, index) =>
      xValues[
        Math.round(
          (index * (xValues.length - 1)) / Math.max(1, Math.min(tickCount, xValues.length) - 1)
        )
      ]!
  )
  const small = dimensions.height < 90
  const tickLabels = small
    ? (false as const)
    : {
        fontSize: 12,
        fontWeight: 500,
        thin: {
          minGap: 14,
          priority: 'ends' as const
        }
      }
  const secondaryField = series.find(
    item => item.field && settings.rightAxisFields?.includes(item.field)
  )?.field
  const secondarySettings = fieldMetricOptions(secondaryField, {
    ...settings,
    min: undefined,
    max: undefined,
    unit: 'none'
  })

  return defineChart({
    marks,
    clip: true,
    scales: {
      x: {
        scale:
          type === 'bar'
            ? scaleBand<number>().domain(xValues).padding(0.2)
            : scaleLinear().domain(bounds ? [bounds.min, bounds.max] : [0, 1]),
        nice: false,
        axis:
          small || settings.showAxes === false
            ? false
            : {
                tickLabels,
                ticks: {
                  ...(type === 'bar' ? { values: bandTicks } : { count: tickCount }),
                  format: (value: number) =>
                    hasTime
                      ? formatDateTime(
                          value,
                          bounds && bounds.max - bounds.min >= 86400_000
                            ? {
                                month: 'short',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit'
                              }
                            : {
                                hour: '2-digit',
                                minute: '2-digit'
                              }
                        )
                      : String(value)
                }
              }
      },
      y: {
        scale: scaleLinear().domain(
          numericDomain(primaryRows, settings, type === 'bar' || type === 'area')
        ),
        nice: settings.max === undefined,
        grid: settings.showGrid !== false,
        axis:
          settings.showAxes === false
            ? false
            : {
                tickLabels,
                label: small ? undefined : settings.axisLabel,
                ticks: {
                  count: Math.max(2, Math.min(5, Math.floor(dimensions.height / 50))),
                  format: (value: number) => formatAxisMetric(value, settings)
                }
              }
      },
      secondary: {
        channel: 'y',
        side: 'right',
        scale: scaleLinear().domain(
          numericDomain(secondaryRows, secondarySettings, type === 'bar' || type === 'area')
        ),
        nice: true,
        axis:
          secondaryRows.length && !small && settings.showAxes !== false
            ? {
                tickLabels,
                label: settings.rightAxisLabel,
                ticks: {
                  count: 4,
                  format: (value: number) => formatAxisMetric(value, secondarySettings)
                }
              }
            : false
      }
    },
    color: { scale: colors },
    focus: settings.tooltipMode === 'multi' ? 'group-x' : 'nearest',
    maxFocusDistance: Infinity
  })
}
