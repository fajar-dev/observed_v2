<script setup lang="ts">
import type { PanelOptions } from '#shared/domain/panel'
import type { QueryResponse } from '#shared/domain/query'
import { queryRowBlocks } from '#shared/transport/query-rows'
import { seriesMetricOptions } from '../domain/threshold-settings'
import { formatMetric, metricColor } from '~/features/queries/domain/metric-format'
import { reduceDisplayValue, toValueSeries } from '~/features/queries/domain/time-series'
import { gaugePercent, sparklinePoints } from '~/features/queries/utils/metric-geometry'

const props = defineProps<{
  results: QueryResponse[]
  type: 'stat' | 'gauge' | 'bargauge'
  options: PanelOptions
  compact?: boolean
}>()
const { t } = useLocalization()
const configuration = computed(() => props.options)
const transformed = computed(() => props.results)
const streaming = computed(() =>
  props.results.some(result => result.overview || queryRowBlocks(result.rows))
)
const { series: prepared } = useChartData(() =>
  streaming.value
    ? {
        results: props.results,
        options: configuration.value,
        type: 'line',
        values: true
      }
    : undefined
)
const statistics = computed(() =>
  (streaming.value ? prepared.value : toValueSeries(transformed.value, configuration.value)).map(
    (item) => {
      const settings = seriesMetricOptions(item, configuration.value)

      return {
        ...item,
        value: reduceDisplayValue(item, settings.reducer),
        settings
      }
    }
  )
)
</script>

<template>
  <UEmpty
    v-if="!statistics.length"
    :title="t('queries.noNumericFields')"
    :description="t('queries.useATableToInspectTheseResults')"
    icon="i-lucide-table-2"
    size="sm"
    class="min-h-none flex-fill overflow-auto"
  />
  <div
    v-else-if="type === 'stat'"
    class="stat-grid grid min-h-none flex-fill items-center gap-space-md overflow-auto py-space-xs"
    :style="{ gridTemplateColumns: `repeat(${Math.min(statistics.length, 3)}, minmax(0, 1fr))` }"
  >
    <div
      v-for="item in statistics"
      :key="item.id ?? item.label"
      class="relative min-w-none overflow-hidden rounded-sm px-space-xs"
      :class="[configuration.statLayout === 'left' ? 'text-left items-start' : 'text-center', configuration.statLayout === 'inline' ? 'flex h-full flex-row items-center justify-between gap-space-md' : statistics.length === 1 ? 'flex h-full flex-col justify-center' : 'py-space-sm']"
      :style="{ containerType: 'inline-size', backgroundColor: configuration.statColorMode === 'background' ? metricColor(item.value, item.settings) + '25' : undefined }"
    >
      <svg
        v-if="configuration.statGraphMode === 'area' && item.points.length > 1"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden="true"
        class="pointer-events-none absolute inset-none h-full w-full opacity-soft"
      >
        <polygon
          :points="'0,100 ' + sparklinePoints(item) + ' 100,100'"
          :fill="metricColor(item.value, item.settings)"
        />
      </svg>
      <p
        v-if="configuration.statTextMode !== 'name' && configuration.statTextMode !== 'none'"
        class="relative font-heading font-semibold leading-tight tracking-tight tabular-nums"
        :class="compact ? (statistics.length === 1 ? 'metric-value break-words' : 'text-title break-words') : 'text-display'"
        :style="{ 'color': configuration.statColorMode === 'none' ? 'var(--ui-text-highlighted)' : metricColor(item.value, item.settings), '--metric-length': Math.max(1, formatMetric(item.value, item.settings).length) }"
      >
        {{ formatMetric(item.value, item.settings) }}
      </p>
      <p
        v-if="!['value', 'none'].includes(configuration.statTextMode ?? 'auto') && (statistics.length > 1 || configuration.displayName || Object.values(configuration.queryAliases ?? {}).some(label => label.trim()) || ['name', 'value_and_name'].includes(configuration.statTextMode ?? 'auto'))"
        class="stat-label mt-space-sm max-w-sidebar truncate text-xs text-muted"
        :title="item.label"
      >
        {{ item.label }}
      </p>
    </div>
  </div>
  <div
    v-else-if="type === 'bargauge'"
    class="flex min-h-none flex-fill flex-col gap-space-lg overflow-auto py-space-sm"
  >
    <div
      v-for="item in statistics"
      :key="item.id ?? item.label"
    >
      <div class="mb-space-xs flex justify-between gap-space-md text-xs">
        <span
          class="truncate text-muted"
          :title="item.label"
        >{{ item.label }}</span><span
          class="min-w-none break-words text-right font-medium"
          :style="{ color: metricColor(item.value, item.settings) }"
        >{{ formatMetric(item.value, item.settings) }}</span>
      </div>
      <div class="h-space-lg overflow-hidden rounded-sm bg-elevated">
        <div
          class="h-full rounded-sm"
          :style="{ width: gaugePercent(item.value, item.settings) + '%', backgroundColor: metricColor(item.value, item.settings, false), backgroundImage: configuration.barGaugeStyle === 'gradient' ? 'linear-gradient(90deg, color-mix(in srgb,' + metricColor(item.value, item.settings, false) + ' 35%, white),' + metricColor(item.value, item.settings, false) + ')' : undefined, maskImage: configuration.barGaugeStyle === 'segments' ? 'repeating-linear-gradient(90deg,#000 0,#000 calc(var(--spacing-space-lg) - 3px),transparent calc(var(--spacing-space-lg) - 3px),transparent var(--spacing-space-lg))' : undefined }"
        />
      </div>
    </div>
  </div>
  <div
    v-else-if="type === 'gauge'"
    class="gauge-grid grid min-h-none flex-fill items-center justify-items-center gap-space-md overflow-auto"
    :style="{ gridTemplateColumns: `repeat(${Math.min(statistics.length, 3)}, minmax(0, 1fr))` }"
  >
    <QueryGauge
      v-for="item in statistics"
      :key="item.id ?? item.label"
      :label="item.label"
      :value="formatMetric(item.value, item.settings)"
      :color="metricColor(item.value, item.settings)"
      :fill-color="metricColor(item.value, item.settings, false)"
      :percent="gaugePercent(item.value, item.settings)"
      :options="configuration"
    />
  </div>
  <p
    v-if="!compact && statistics.length >= 24"
    class="mt-space-md shrink-none text-xs text-warning"
  >
    {{ t('queries.showingUpTo24Series') }}
  </p>
</template>
