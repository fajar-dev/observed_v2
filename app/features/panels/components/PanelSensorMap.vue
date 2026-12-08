<script setup lang="ts">
import { panelImageSourceIssue } from '#shared/domain/panel-image'
import type { PanelOptions } from '#shared/domain/panel'
import type { QueryResponse } from '#shared/domain/query'
import { toSensorMapSeries, reduceDisplayValue } from '~/features/queries/domain/time-series'
import { fieldMetricOptions } from '~/features/queries/domain/field-appearance'
import { formatMetric, metricColor } from '~/features/queries/domain/metric-format'

const props = defineProps<{
  options: PanelOptions
  results: QueryResponse[]
}>()
const { t, translate } = useLocalization()
const placement = useSensorMapPlacement()
const failed = ref(false)
const validImage = computed(
  () => props.options.imageSource && !panelImageSourceIssue(props.options.imageSource)
)

function place(event: MouseEvent) {
  if (!placement?.active.value || !bounds.value.width || !frame.value) {
    return
  }

  const rect = frame.value.getBoundingClientRect()
  placement.place(
    ((event.clientX - rect.left - bounds.value.x) * 100) / bounds.value.width,
    ((event.clientY - rect.top - bounds.value.y) * 100) / bounds.value.height
  )
}

const image = useTemplateRef<HTMLImageElement>('image')
const bounds = ref({
  width: 0,
  height: 0,
  x: 0,
  y: 0
})
const frame = useTemplateRef<HTMLDivElement>('frame')
const series = computed(() =>
  toSensorMapSeries(
    props.results,
    props.options,
    (props.options.sensorMarkers ?? []).map(marker => marker.series)
  )
)
const markers = computed(() =>
  (props.options.sensorMarkers ?? []).map((marker) => {
    const item = series.value.find(
      item => item.id === marker.series || item.field === marker.series
    )
    const settings = fieldMetricOptions(item?.field, props.options)
    const value = item ? reduceDisplayValue(item, props.options.reducer) : null

    return {
      ...marker,
      text: item ? formatMetric(value, settings) : '—',
      color: item ? metricColor(value, settings) : 'var(--ui-text-muted)'
    }
  })
)

function measure() {
  const element = image.value
  const root = frame.value

  if (!element?.naturalWidth || !root) {
    return
  }

  const scale = Math.min(
    root.clientWidth / element.naturalWidth,
    root.clientHeight / element.naturalHeight
  )
  const width = element.naturalWidth * scale
  const height = element.naturalHeight * scale
  bounds.value = {
    width,
    height,
    x: (root.clientWidth - width) / 2,
    y: (root.clientHeight - height) / 2
  }
}

let observer: ResizeObserver | undefined
onMounted(() => {
  observer = new ResizeObserver(measure)

  if (frame.value) {
    observer.observe(frame.value)
  }
})
onBeforeUnmount(() => observer?.disconnect())
watch(
  () => props.options.imageSource,
  () => {
    failed.value = false
    bounds.value = {
      width: 0,
      height: 0,
      x: 0,
      y: 0
    }
  }
)
</script>

<template>
  <div
    ref="frame"
    class="relative h-full min-h-compact w-full overflow-hidden rounded-sm"
    :class="placement?.active.value ? 'cursor-crosshair' : undefined"
    @click="place"
  >
    <p
      v-if="placement?.active.value"
      class="pointer-events-none absolute top-space-sm left-space-sm z-sticky rounded-md bg-default px-space-sm py-space-xs text-xs text-primary shadow-card"
      role="status"
    >
      {{ translate('Click the image to place the selected marker') }}
    </p>
    <img
      v-if="validImage && !failed"
      ref="image"
      :src="options.imageSource"
      referrerpolicy="no-referrer"
      :alt="options.imageAlt || translate('Structure sensor plan')"
      class="absolute inset-none h-full w-full object-contain"
      @load="measure"
      @error="failed=true"
    >
    <UEmpty
      v-else
      :title="failed ? t('panels.imageUnavailable') : translate('Add a structure photo or plan')"
      :description="failed ? t('panels.checkTheUrlOrUploadAnotherImage') : translate('Place sensor markers on the image to show live readings.')"
      icon="i-lucide-map-pinned"
      class="h-full"
    />
    <div
      v-if="bounds.width && !failed"
      class="pointer-events-none absolute"
      :style="{ left: bounds.x+'px', top: bounds.y+'px', width: bounds.width+'px', height: bounds.height+'px' }"
    >
      <UTooltip
        v-for="marker in markers"
        :key="marker.id"
        :text="marker.label + ': ' + marker.text"
      >
        <button
          type="button"
          class="pointer-events-auto absolute flex -translate-x-1/2 -translate-y-1/2 items-center gap-space-xs rounded-lg bg-default px-space-sm py-space-xs text-xs font-semibold text-highlighted shadow-popover ring ring-muted"
          :style="{ left: marker.x+'%', top: marker.y+'%', pointerEvents: placement?.active.value ? 'none' : undefined }"
          :aria-label="marker.label + ': ' + marker.text"
        >
          <span
            class="size-icon-sm shrink-none"
            :class="marker.shape==='square' ? 'rounded-sm' : marker.shape==='diamond' ? 'rotate-45 rounded-sm' : marker.shape==='triangle' ? '' : 'rounded-full'"
            :style="{ backgroundColor: marker.color, clipPath: marker.shape==='triangle'?'polygon(50% 0,100% 100%,0 100%)':undefined }"
          />
          <span v-if="options.markerLabels !== false">{{ marker.label }}<span class="ml-space-xs font-mono">{{ marker.text }}</span></span>
        </button>
      </UTooltip>
    </div>
  </div>
</template>
