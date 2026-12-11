import type { ChartTooltipReading } from './chart-tooltip'
import { chartTooltipReadings } from './chart-tooltip'
import type { EChartsCoreOption } from 'echarts/core'
import type { PanelOptions } from '#shared/domain/panel'
import type { QueryResponse } from '#shared/domain/query'
import type { TimeSeries } from '../domain/time-series'
import { seriesMetricOptions } from '../domain/threshold-settings'
import { timeSeriesBounds } from '../domain/time-series'
import { fieldMetricOptions, fieldAppearance } from '../domain/field-appearance'
import { formatAxisMetric, formatMetric } from '../domain/metric-format'
import { formatDateTime } from '~/shared/utils/date-time'
import { numericDomain, seriesKey } from './chart-domain'
import type { ChartDatum } from './chart-domain'
import {
  chartThresholdBands,
  chartThresholdPieces,
  chartThresholdRules,
  seriesThresholdDisplay
} from '../domain/chart-thresholds'
import { chartLineWidth } from './chart-line-width'
import { sampleChartSeries } from './chart-sampling'

export interface ChartTheme {
  text: string
  grid: string
  background: string
  fontFamily?: string
}

export function canvasChartOptions(
  series: TimeSeries[],
  type: 'line' | 'area' | 'bar',
  options: PanelOptions,
  hasTime: boolean,
  timeRange: QueryResponse['timeRange'],
  size: {
    width: number
    height: number
  },
  colors: string[],
  theme: ChartTheme,
  selectTooltip: (readings: ChartTooltipReading[]) => ChartTooltipReading[] = readings => readings
): EChartsCoreOption {
  const bounds = timeSeriesBounds(series, timeRange)
  const plotted =
    type === 'bar' || options.stacking === 'normal'
      ? series
      : sampleChartSeries(series, size.width, bounds)
  const secondary = (item: TimeSeries) =>
    !!item.field && !!options.rightAxisFields?.includes(item.field)
  const totals = new Map<string, number>()
  const domains: ChartDatum[][] = [[], []]
  const xValues =
    type === 'bar' || options.stacking === 'normal'
      ? [...new Set(plotted.flatMap(item => item.points.map(point => point.x)))].sort(
          (a, b) => a - b
        )
      : []

  for (const item of plotted) {
    const axis = secondary(item) ? 1 : 0

    for (const point of item.points) {
      const key = `${axis}:${point.x}:${point.y < 0}`
      const base = options.stacking === 'normal' ? (totals.get(key) ?? 0) : 0
      const top = base + point.y
      totals.set(key, top)
      domains[axis]!.push({
        base,
        top
      })
    }
  }

  const lineKeys = new Set<string>()
  const referenceLines = plotted.map((item) => {
    const display = seriesThresholdDisplay(type, options, item.queryIndex, item.field)

    if (display !== 'lines' && display !== 'both') {
      return []
    }

    const settings = seriesMetricOptions(item, options)

    return chartThresholdRules(item.field, options, item.queryIndex).flatMap((rule) => {
      const scope = fieldAppearance(item.field, options).thresholdOverride
        ? `field:${item.field}`
        : item.queryIndex !== undefined && options.queryThresholds?.[String(item.queryIndex)]
          ? `query:${item.queryIndex}`
          : 'panel'
      const key = `${secondary(item)}:${rule.value}:${rule.operator ?? 'gte'}:${rule.color}:${scope}:${settings.thresholdLineStyle}:${settings.thresholdShowLabels}`

      if (lineKeys.has(key)) {
        return []
      }

      lineKeys.add(key)
      const comparison = {
        gt: '>',
        gte: '≥',
        lt: '<',
        lte: '≤'
      }[rule.operator ?? 'gte']
      const prefix = fieldAppearance(item.field, options).thresholdOverride
        ? `${item.field} · `
        : item.queryIndex !== undefined && options.queryThresholds?.[String(item.queryIndex)]
          ? String.fromCharCode(65 + item.queryIndex) + ' · '
          : ''
      const label = `${prefix}${comparison} ${formatMetric(rule.value, {
        ...settings,
        valueMappings: []
      })}`

      return [
        {
          name: label,
          yAxis: rule.value,
          lineStyle: {
            color: rule.color,
            type: settings.thresholdLineStyle ?? 'dashed'
          },
          label: {
            formatter: label,
            show: settings.thresholdShowLabels !== false
          }
        }
      ]
    })
  })

  const rightSettings = fieldMetricOptions(series.find(secondary)?.field, {
    ...options,
    min: undefined,
    max: undefined,
    unit: 'none'
  })
  const small = size.height < 90
  const axes = options.showAxes !== false && !small
  const formatX = (value: number) =>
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

  return {
    animation: false,
    textStyle: {
      color: theme.text,
      fontFamily: theme.fontFamily ?? 'sans-serif',
      fontSize: 12
    },
    grid: {
      left: axes ? 8 : 0,
      right: axes ? 12 : 0,
      top: axes ? 24 : 4,
      bottom: axes ? 8 : 0,
      containLabel: axes
    },
    xAxis: {
      type: type === 'bar' ? 'category' : 'value',
      ...(type === 'bar'
        ? { data: xValues.map(String) }
        : {
            min: bounds?.min ?? 0,
            max: bounds?.max ?? 1
          }),
      show: axes,
      axisLine: { lineStyle: { color: theme.grid } },
      axisTick: { show: false },
      splitLine: { show: false },
      splitNumber: Math.max(2, Math.min(6, Math.floor(size.width / 120))),
      axisLabel: {
        color: theme.text,
        hideOverlap: true,
        ...(type === 'bar'
          ? {
              interval: Math.max(
                0,
                Math.ceil(xValues.length / Math.max(2, Math.min(6, Math.floor(size.width / 120))))
                - 1
              )
            }
          : {}),
        formatter: (value: string | number) => formatX(Number(value))
      }
    },
    yAxis: [options, rightSettings].map((settings, axis) => {
      const [min, max] = numericDomain(domains[axis]!, settings, type !== 'line')

      return {
        type: 'value',
        position: axis ? 'right' : 'left',
        min,
        max,
        show: axes && (axis === 0 || domains[axis]!.length > 0),
        name: axis ? options.rightAxisLabel : options.axisLabel,
        nameTextStyle: { color: theme.text },
        axisLabel: {
          color: theme.text,
          formatter: (value: number) => formatAxisMetric(value, settings)
        },
        splitNumber: Math.max(2, Math.min(5, Math.floor(size.height / 50))),
        splitLine: {
          show: axis === 0 && options.showGrid !== false,
          lineStyle: { color: theme.grid }
        }
      }
    }),
    tooltip: {
      trigger: 'axis',
      axisPointer: {
        type: 'line',
        snap: true
      },
      renderMode: 'html',
      confine: true,
      backgroundColor: theme.background,
      borderColor: theme.grid,
      textStyle: { color: theme.text },
      formatter: (input: unknown) => {
        const readings = selectTooltip(chartTooltipReadings(input, plotted, options))

        if (!readings.length) {
          return ''
        }

        const root = document.createElement('div')
        root.dataset.chartTooltip = ''

        for (const reading of readings) {
          const line = document.createElement('div')
          const time =
            hasTime && reading.timestamp !== undefined
              ? formatDateTime(reading.timestamp) + ' · '
              : ''
          line.textContent = `${time}${reading.series.label}: ${formatMetric(reading.value, seriesMetricOptions(reading.series, options))}`
          root.append(line)
        }

        return root
      }
    },
    visualMap: plotted.flatMap((item, index) => {
      const display = seriesThresholdDisplay(type, options, item.queryIndex, item.field)
      const pieces =
        display === 'segments' || display === 'both'
          ? chartThresholdPieces(chartThresholdBands(item.field, options, item.queryIndex))
          : []

      return pieces.length
        ? [
            {
              type: 'piecewise',
              show: false,
              seriesIndex: index,
              dimension: 1,
              pieces,
              outOfRange: { color: options.color }
            }
          ]
        : []
    }),
    series: plotted.map((item, index) => {
      const display = seriesThresholdDisplay(type, options, item.queryIndex, item.field)
      const bands =
        display === 'segments' || display === 'both'
          ? chartThresholdBands(item.field, options, item.queryIndex)
          : []
      const color = bands.length === 1 ? bands[0]!.color : bands.length ? undefined : colors[index]!
      const values =
        type === 'bar' || options.stacking === 'normal'
          ? new Map(item.points.map(point => [point.x, point.y]))
          : undefined

      return {
        id: seriesKey(item),
        markLine: {
          silent: true,
          animation: false,
          symbol: ['none', 'none'],
          lineStyle: {
            type: options.thresholdLineStyle ?? 'dashed',
            width: 1.5
          },
          label: {
            show: options.thresholdShowLabels !== false,
            position: 'insideEndTop',
            color: theme.text,
            fontSize: 10
          },
          data: referenceLines[index]
        },
        name: item.label,
        type: type === 'bar' ? 'bar' : 'line',
        yAxisIndex: secondary(item) ? 1 : 0,
        data: values
          ? xValues.map(x =>
              type === 'bar' ? (values.get(x) ?? null) : [x, values.get(x) ?? null]
            )
          : item.points.map(point => [point.x, point.y]),
        ...(options.stacking === 'normal'
          ? {
              stack: secondary(item) ? 'secondary' : 'primary',
              stackStrategy: 'samesign'
            }
          : {}),
        clip: true,
        smooth: options.lineInterpolation === 'smooth' ? 0.25 : false,
        smoothMonotone: 'x',
        connectNulls: options.stacking === 'normal',
        step:
          options.lineInterpolation === 'stepBefore'
            ? 'start'
            : options.lineInterpolation === 'stepAfter'
              ? 'end'
              : false,
        showSymbol: options.showPoints ?? item.points.length === 1,
        symbolSize: options.pointSize ?? 5,
        ...(type === 'bar'
          ? {
              ...(options.barWidth === undefined ? {} : { barMaxWidth: options.barWidth + '%' }),
              label: {
                show: options.barShowValues ?? false,
                position: 'top',
                color: theme.text,
                formatter: (input: { value: number }) =>
                  formatMetric(input.value, seriesMetricOptions(item, options))
              },
              labelLayout: { hideOverlap: true }
            }
          : {}),
        lineStyle: {
          color,
          width: chartLineWidth(series, options.lineWidth, size.width, bounds),
          type: options.strokeStyle ?? 'solid'
        },
        itemStyle: {
          color,
          borderRadius: type === 'bar' ? (options.barRadius ?? 2) : 0
        },
        ...(type === 'area'
          ? {
              areaStyle: {
                color:
                  color && options.areaFill === 'gradient' && !bands.length
                    ? {
                        type: 'linear',
                        x: 0,
                        y: 0,
                        x2: 0,
                        y2: 1,
                        colorStops: [
                          {
                            offset: 0,
                            color
                          },
                          {
                            offset: 1,
                            color: 'transparent'
                          }
                        ]
                      }
                    : color,
                opacity: options.fill / 100
              }
            }
          : {}),
        emphasis: { disabled: true }
      }
    })
  }
}
