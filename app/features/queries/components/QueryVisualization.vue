<script setup lang="ts">
import type { Panel, PanelOptions } from '#shared/domain/panel'
import type { QueryResponse } from '#shared/domain/query'
import { defaultPanelOptions, panelUsesQueries } from '#shared/domain/panel'
import { toTimeSeries, transformResults } from '~/features/queries/domain/time-series'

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
const configuration = computed(() => props.options ?? defaultPanelOptions())
const transformed = computed(() =>
  props.raw ? props.results : transformResults(props.results, configuration.value)
)
const rowCount = computed(() =>
  transformed.value.reduce((total, result) => total + result.rows.length, 0)
)
const series = computed(() =>
  ['line', 'area', 'bar'].includes(props.type)
    ? toTimeSeries(transformed.value, configuration.value.displayName, configuration.value)
    : []
)
const hasTime = computed(() =>
  transformed.value.some(result =>
    result.columns.some(column => column === '_time' || column === 'time')
  )
)
const timeRange = computed(() => props.results.find(result => result.timeRange)?.timeRange)
</script>

<template>
  <div
    class="query-visualization flex min-h-none min-w-none flex-col"
    :class="compact ? 'h-full flex-fill' : 'min-h-modal'"
    :style="compact ? { containerType: 'size' } : undefined"
  >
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
      :time-range="timeRange"
      :class="compact ? 'flex-fill' : 'h-modal'"
    />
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
