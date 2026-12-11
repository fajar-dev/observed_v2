<script setup lang="ts">
import { init, use } from 'echarts/core'
import type { EChartsType } from 'echarts/core'
import { LineChart, BarChart } from 'echarts/charts'
import {
  GridComponent,
  TooltipComponent,
  DataZoomComponent,
  VisualMapPiecewiseComponent,
  MarkLineComponent
} from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { canvasChartOptions } from '../utils/canvas-chart-options'
import type { ChartTooltipReading } from '../utils/chart-tooltip'

import type { PanelOptions } from '#shared/domain/panel'
import type { QueryResponse } from '#shared/domain/query'
import type { TimeSeries } from '~/features/queries/domain/time-series'
import { fieldAppearance } from '~/features/queries/domain/field-appearance'
import { seriesMetricOptions } from '../domain/threshold-settings'
import { formatMetric } from '~/features/queries/domain/metric-format'
import { reduceValues, seriesColor } from '~/features/queries/domain/time-series'
import { chartStackValue, seriesKey } from '~/features/queries/utils/chart-domain'

use([
  LineChart,
  BarChart,
  GridComponent,
  TooltipComponent,
  DataZoomComponent,
  VisualMapPiecewiseComponent,
  MarkLineComponent,
  CanvasRenderer
])

const { t } = useLocalization()

const props = defineProps<{
  series: TimeSeries[]
  type: 'line' | 'area' | 'bar'
  options: PanelOptions
  hasTime: boolean
  timeRange?: QueryResponse['timeRange']
}>()
const emit = defineEmits<{
  viewport: [
    range: {
      from: number
      to: number
    }
  ]
}>()
const plot = ref<HTMLDivElement>()
const frame = ref<HTMLDivElement>()
const frameWidth = ref(600)
const hidden = ref<string[]>([])
const size = ref({
  width: 600,
  height: 250
})
const colors = computed(() =>
  props.series.map((item, index) =>
    seriesColor(
      item,
      index,
      props.options.colorMode === 'thresholds'
        ? {
            ...props.options,
            colorMode: 'palette'
          }
        : props.options
    )
  )
)
const legendSeries = computed(() =>
  props.series
    .map((item, index) => ({
      ...item,
      index
    }))
    .filter(item => !fieldAppearance(item.field, props.options).hideLegend)
)
const visible = computed(() => props.series.filter(item => !hidden.value.includes(seriesKey(item))))
const visibleColors = computed(() =>
  visible.value.map(
    item =>
      colors.value[props.series.findIndex(original => seriesKey(original) === seriesKey(item))]!
  )
)
const colorMode = useColorMode()
let chart: EChartsType | undefined
let renderFrame = 0
let pointerY: number | undefined

function selectTooltip(readings: ChartTooltipReading[]) {
  if (props.options.tooltipMode === 'multi' || readings.length < 2) {
    return readings
  }

  let nearest = readings[0]!
  let distance = Infinity

  for (const reading of readings) {
    const index = visible.value.findIndex(item => seriesKey(item) === seriesKey(reading.series))
    const x = props.type === 'bar' ? String(reading.timestamp) : reading.timestamp
    const value =
      props.options.stacking === 'normal' && reading.timestamp !== undefined
        ? chartStackValue(visible.value, index, reading.timestamp, props.options)
        : reading.value
    const pixel = chart?.convertToPixel({ seriesIndex: index }, [x, value])
    const delta =
      Array.isArray(pixel) && pointerY !== undefined ? Math.abs(Number(pixel[1]) - pointerY) : 0

    if (delta < distance) {
      nearest = reading
      distance = delta
    }
  }

  return [nearest]
}

function renderChart() {
  cancelAnimationFrame(renderFrame)
  renderFrame = requestAnimationFrame(() => {
    if (!plot.value) {
      return
    }

    const width = Math.round(plot.value.clientWidth)
    const height = Math.round(plot.value.clientHeight)

    if (width <= 0 || height <= 0) {
      return
    }

    if (!chart) {
      chart = init(plot.value, undefined, {
        renderer: 'canvas',
        width,
        height,
        devicePixelRatio: Math.min(devicePixelRatio || 1, 2)
      })
      chart.on('datazoom', (event: unknown) => {
        const item = event as {
          start?: number
          end?: number
          batch?: {
            start?: number
            end?: number
          }[]
        }
        const value = item.batch?.[0] ?? item
        const bounds = props.timeRange
          ? {
              min: Date.parse(props.timeRange.from),
              max: Date.parse(props.timeRange.to)
            }
          : undefined

        if (!bounds || value.start === undefined || value.end === undefined) {
          return
        }

        const span = bounds.max - bounds.min
        const from = bounds.min + (span * value.start) / 100
        const to = bounds.min + (span * value.end) / 100

        if (Number.isFinite(from) && Number.isFinite(to) && to > from) {
          emit('viewport', {
            from,
            to
          })
        }
      })
      chart.getZr().on('mousemove', (event) => {
        pointerY = event.offsetY
      })
    } else if (chart.getWidth() !== width || chart.getHeight() !== height) {
      chart.resize({
        width,
        height
      })
    }

    const style = getComputedStyle(plot.value)
    const option = canvasChartOptions(
      visible.value,
      props.type,
      props.options,
      props.hasTime,
      props.timeRange,
      {
        width,
        height
      },
      visibleColors.value,
      {
        text: style.getPropertyValue('--ui-text-muted').trim() || style.color,
        fontFamily: style.fontFamily,
        grid: style.getPropertyValue('--ui-border').trim() || '#d1d5db',
        background: style.getPropertyValue('--ui-bg').trim() || '#ffffff'
      },
      selectTooltip
    )
    option.dataZoom =
      props.hasTime && props.timeRange && props.type !== 'bar'
        ? [
            {
              type: 'inside',
              zoomOnMouseWheel: 'shift',
              moveOnMouseWheel: false,
              moveOnMouseMove: false,
              filterMode: 'none',
              start: 0,
              end: 100
            }
          ]
        : []
    chart.setOption(option, {
      replaceMerge: ['series', 'dataZoom', 'visualMap'],
      lazyUpdate: true
    })
  })
}

watch(
  [
    () => props.series,
    () => JSON.stringify(props.options),
    () => props.type,
    () => props.timeRange,
    hidden,
    size,
    () => colorMode.value,
    () => getFormattingLocale()
  ],
  renderChart
)
const rightLegend = computed(
  () => props.options.legendPlacement === 'right' && frameWidth.value >= 560
)
const calculationLabels = {
  last: 'Last',
  lastNotNull: 'Last non-null',
  mean: 'Mean',
  min: 'Min',
  max: 'Max',
  sum: 'Total',
  count: 'Count'
}

function toggle(key: string) {
  hidden.value = hidden.value.includes(key)
    ? hidden.value.filter(item => item !== key)
    : [...hidden.value, key]
}

let observer: ResizeObserver | undefined
onMounted(() => {
  renderChart()
  observer = new ResizeObserver((entries) => {
    for (const entry of entries) {
      if (entry.target === frame.value) {
        frameWidth.value = Math.round(entry.contentRect.width)
      }

      if (entry.target === plot.value) {
        size.value = {
          width: Math.max(1, Math.round(entry.contentRect.width)),
          height: Math.max(1, Math.round(entry.contentRect.height))
        }
      }
    }
  })

  if (plot.value) {
    observer.observe(plot.value)
  }

  if (frame.value) {
    observer.observe(frame.value)
  }
})
onBeforeUnmount(() => {
  observer?.disconnect()
  cancelAnimationFrame(renderFrame)
  chart?.dispose()
  chart = undefined
})
</script>

<template>
  <div
    ref="frame"
    class="query-chart flex min-h-none min-w-none gap-space-sm"
    :class="rightLegend ? 'flex-row' : 'flex-col'"
  >
    <div
      ref="plot"
      role="img"
      :aria-label="type + ' chart of query results: ' + visible.map(item => item.label).join(', ')"
      class="chart-plot relative min-h-none min-w-none flex-fill overflow-hidden text-muted"
    />
    <div
      v-if="options.legend"
      class="chart-legend min-h-none min-w-none shrink-none overflow-auto"
      :class="rightLegend ? 'max-h-full' : 'max-h-legend'"
      :style="rightLegend ? { width: `min(40%, ${options.legendWidth ?? 240}px)` } : undefined"
      role="group"
      :aria-label="t('queries.chartSeries')"
    >
      <table
        v-if="options.legendMode === 'table'"
        class="w-full border-collapse text-xs"
      >
        <thead class="sticky top-none bg-default text-dimmed">
          <tr>
            <th class="px-space-xs pb-space-xs text-left font-normal">
              {{ t('queries.name') }}
            </th><th
              v-for="calc in options.legendCalculations ?? []"
              :key="calc"
              class="px-space-sm pb-space-xs text-right font-normal whitespace-nowrap"
            >
              {{ calculationLabels[calc] }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="item in legendSeries"
            :key="seriesKey(item)"
          >
            <td class="max-w-full px-space-xs py-space-xxs">
              <button
                type="button"
                class="flex w-full min-w-none items-center gap-space-sm text-left text-muted hover:text-highlighted"
                :title="item.label"
                :aria-pressed="!hidden.includes(seriesKey(item))"
                @click="toggle(seriesKey(item))"
              >
                <span
                  class="h-space-xxs w-space-md shrink-none"
                  :style="{ backgroundColor: colors[item.index] }"
                />
                <span
                  class="truncate"
                  :class="hidden.includes(seriesKey(item)) ? 'line-through opacity-muted' : ''"
                >{{ item.label }}</span>
              </button>
            </td>
            <td
              v-for="calc in options.legendCalculations ?? []"
              :key="calc"
              class="px-space-sm py-space-xxs text-right text-muted tabular-nums whitespace-nowrap"
            >
              {{ formatMetric(reduceValues(item, calc), seriesMetricOptions(item, options)) }}
            </td>
          </tr>
        </tbody>
      </table>
      <div
        v-else
        class="flex flex-wrap gap-x-space-lg gap-y-space-xs px-space-xs pb-space-xs"
        :class="rightLegend ? 'justify-start' : 'justify-center'"
      >
        <button
          v-for="item in legendSeries"
          :key="seriesKey(item)"
          type="button"
          class="flex min-w-none max-w-full items-center gap-space-sm rounded-md px-space-xs py-space-xxs text-left text-xs text-muted hover:bg-elevated focus-visible:outline-medium focus-visible:outline-primary"
          :class="hidden.includes(seriesKey(item)) ? 'opacity-muted' : ''"
          :title="item.label"
          :aria-pressed="!hidden.includes(seriesKey(item))"
          @click="toggle(seriesKey(item))"
        >
          <span
            class="h-space-xxs w-space-md shrink-none"
            :style="{ backgroundColor: colors[item.index] }"
          />
          <span
            class="truncate"
            :class="hidden.includes(seriesKey(item)) ? 'line-through' : ''"
          >{{ item.label }}</span>
        </button>
      </div>
    </div>
  </div>
</template>
