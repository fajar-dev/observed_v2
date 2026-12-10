<script setup lang="ts">
import type { Panel, PanelOptions } from '#shared/domain/panel'
import type { QueryResponse } from '#shared/domain/query'
import { defaultPanelOptions, panelUsesQueries } from '#shared/domain/panel'
import { queryRowBlocks } from '#shared/transport/query-rows'
import { transformResults } from '~/features/queries/domain/time-series'

const { t } = useLocalization()
const props = withDefaults(
  defineProps<{
    results: QueryResponse[]
    type: Panel['type']
    options?: PanelOptions
    compact?: boolean
    raw?: boolean
  }>(),
  { compact: false }
)
const apiRequest = useApiRequest()
const zoomed = shallowRef<QueryResponse[]>()
let zoomRequest: AbortController | undefined
const displayResults = computed(() => zoomed.value ?? props.results)
const viewport = ref<{
  from: number
  to: number
}>()
watch(
  () =>
    props.results.map(result => result.overview?.snapshotId ?? result.timeRange?.from).join('|'),
  () => {
    if (
      viewport.value
      && props.results.length
      && props.results.every(result => result.overview?.complete !== false)
    ) {
      void selectViewport({ ...viewport.value })

      return
    }

    resetViewport()
  }
)
const configuration = computed(() => props.options ?? defaultPanelOptions())
const chartType = computed(() => ['line', 'area', 'bar'].includes(props.type))
const transformed = computed(() =>
  props.raw || chartType.value || props.results.some(result => queryRowBlocks(result.rows))
    ? displayResults.value
    : transformResults(displayResults.value, configuration.value)
)
const rowCount = computed(() =>
  transformed.value.reduce(
    (total, result) => total + (result.overview?.rowCount ?? result.rows.length),
    0
  )
)
const {
  series,
  pending: chartPending,
  failed: chartFailed
} = useChartData(() =>
  chartType.value
    ? {
        results: displayResults.value,
        options: configuration.value,
        type: props.type as 'line' | 'area' | 'bar',
        viewport: viewport.value
      }
    : undefined
)
const hasTime = computed(() =>
  transformed.value.some(result =>
    result.columns.some(column => column === '_time' || column === 'time')
  )
)
const timeRange = computed(() => props.results.find(result => result.timeRange)?.timeRange)

async function selectViewport(value: {
  from: number
  to: number
}) {
  viewport.value = value
  zoomRequest?.abort()

  if (!props.results.some(result => result.overview?.snapshotId)) {
    return
  }

  const current = new AbortController()
  zoomRequest = current

  try {
    const values = await Promise.all(
      props.results.map(async result =>
        result.overview?.snapshotId
          ? {
              ...(await apiRequest<QueryResponse>('queries/results/' + result.overview.snapshotId, {
                query: {
                  from: new Date(value.from).toISOString(),
                  to: new Date(value.to).toISOString()
                },
                signal: current.signal
              })),
              ...('queryIndex' in result
                ? {
                    queryIndex: result.queryIndex,
                    queryCount: (result as { queryCount?: number }).queryCount
                  }
                : {})
            }
          : result
      )
    )

    if (!current.signal.aborted) {
      zoomed.value = values
    }
  } catch {
    if (!current.signal.aborted) {
      viewport.value = undefined
      zoomed.value = undefined
    }
  }
}

function resetViewport() {
  zoomRequest?.abort()
  viewport.value = undefined
  zoomed.value = undefined
}

onScopeDispose(() => zoomRequest?.abort())
</script>

<template>
  <div
    class="query-visualization flex min-h-none min-w-none flex-col"
    :class="compact ? 'h-full flex-fill' : 'min-h-modal'"
    :style="compact ? { containerType: 'size' } : undefined"
  >
    <p
      v-if="results.some(result => result.overview && !result.overview.complete)"
      class="mb-space-xs text-xs text-muted"
      role="status"
    >
      {{ t('queries.receivingData') }}
    </p>
    <div
      v-if="type === 'text'"
      class="min-h-none flex-fill overflow-auto p-space-md leading-loose whitespace-pre-wrap"
      :class="[configuration.textSize === 'lg' ? 'text-display' : configuration.textSize === 'sm' ? 'text-xs' : 'text-sm', configuration.textAlign === 'center' ? 'text-center' : configuration.textAlign === 'right' ? 'text-right' : 'text-left']"
    >
      {{ configuration.text || t('queries.addTextInThePanelOptions') }}
    </div>
    <PanelImage
      v-else-if="type === 'image'"
      :source="configuration.imageSource"
      :alt="configuration.imageAlt"
      :fit="configuration.imageFit"
    />
    <PanelSensorMap
      v-else-if="type === 'sensor-map'"
      :options="configuration"
      :results="transformed"
    />
    <UEmpty
      v-else-if="!rowCount"
      icon="i-lucide-chart-no-axes-combined"
      :title="t('queries.noData')"
      :description="t('queries.runAQueryOrAdjustTheTimeRange')"
      size="sm"
      class="min-h-none flex-fill overflow-auto"
    />
    <QueryStoredTable
      v-else-if="type === 'table' && results.some(result => result.overview) && !raw"
      :results="results"
      :options="configuration"
      :compact="compact"
    />
    <QueryResultTable
      v-else-if="type === 'table'"
      :results="transformed"
      :options="configuration"
      :compact="compact"
      :raw="raw"
    />
    <QueryStatistics
      v-else-if="type === 'stat' || type === 'gauge' || type === 'bargauge'"
      :type="type"
      :results="transformed"
      :options="configuration"
      :compact="compact"
    />
    <div
      v-else-if="chartPending && !series.length"
      class="flex flex-fill items-center justify-center text-muted"
      role="status"
    >
      <UIcon
        name="i-lucide-loader-circle"
        class="size-icon-md animate-spin"
      />
    </div>
    <UEmpty
      v-else-if="chartFailed"
      :title="t('queries.chartPreparationFailed')"
      :description="t('queries.runQueryAgain')"
      size="sm"
      class="min-h-none flex-fill overflow-auto"
    />
    <UEmpty
      v-else-if="!series.length"
      :title="t('queries.noNumericFields')"
      :description="t('queries.useATableToInspectTheseResults')"
      icon="i-lucide-table-2"
      size="sm"
      class="min-h-none flex-fill overflow-auto"
    />
    <QueryChart
      v-else
      :series="series"
      :type="type"
      :options="configuration"
      :has-time="hasTime"
      :time-range="viewport ? { from: new Date(viewport.from).toISOString(), to: new Date(viewport.to).toISOString() } : timeRange"
      :class="compact ? 'flex-fill' : 'h-modal'"
      @viewport="selectViewport($event)"
    />
    <div
      v-if="chartType && viewport"
      class="mt-space-xs flex justify-end"
    >
      <UButton
        size="xs"
        color="neutral"
        variant="ghost"
        :label="t('queries.resetZoom')"
        @click="resetViewport()"
      />
    </div>
    <p
      v-if="compact && results.some(result => result.truncated)"
      class="mt-space-xs shrink-none text-xs text-warning"
    >
      {{ t('queries.partialQueryResult') }} {{ rowCount.toLocaleString(getFormattingLocale()) }}
      {{ t('queries.rowsReturnedNarrowTheTimeRangeOrAggregateTheQuery') }}
    </p>

    <p
      v-if="!compact && panelUsesQueries(type) && results.length"
      class="mt-space-md shrink-none text-xs text-dimmed"
    >
      {{ rowCount.toLocaleString(getFormattingLocale()) }} {{ t('common.rows') }}
      {{ results.reduce((sum, result) => sum + result.duration, 0) }} {{ t('common.ms') }}
      <span
        v-if="results.some(result => result.truncated)"
        class="text-warning"
      >
        {{ t('queries.queryLimitReached') }}</span>
      <span
        v-if="series.length >= 24"
        class="text-warning"
      >
        {{ t('queries.showingUpTo24Series') }}</span>
    </p>
  </div>
</template>
