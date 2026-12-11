<script setup lang="ts">
import { useResizeObserver } from '@vueuse/core'
import type { QueryResult } from '../domain/query-result'
import { queryTableRange } from '../domain/table-window'
import type { QueryTableRange } from '../domain/table-window'
import { queryRowBlocks } from '#shared/transport/query-rows'
import { queryThresholdOptions } from '../domain/threshold-settings'
import { transformResults } from '../domain/time-series'
import type { PanelOptions } from '#shared/domain/panel'
import type { QueryResponse } from '#shared/domain/query'
import { formatRawQueryCell } from '~/features/queries/domain/query-result'
import { findValueMapping } from '#shared/utils/value-mappings'
import { gaugePercent } from '~/features/queries/utils/metric-geometry'
import { fieldAppearance, fieldMetricOptions } from '~/features/queries/domain/field-appearance'
import { formatTableCell, metricColor } from '~/features/queries/domain/metric-format'

const props = defineProps<{
  results: QueryResult[]
  options: PanelOptions
  compact?: boolean
  raw?: boolean
  storedWindow?: {
    offset: number
    total: number
  }
  loading?: boolean
}>()
const emit = defineEmits<{ viewport: [range: QueryTableRange] }>()
const scroller = useTemplateRef<HTMLElement>('scroller')
const scrollTop = ref(0)
const viewportHeight = ref(400)
const rowHeight = ref(32)
const headerHeight = ref(0)
const configuration = computed(() =>
  props.raw
    ? props.options
    : queryThresholdOptions(props.options, props.results[0]?.queryIndex ?? 0)
)
const transformed = computed(() => props.results)
const page = ref(1)
const pageSize = 100
const total = computed(
  () =>
    props.storedWindow?.total
    ?? transformed.value.reduce((count, result) => count + result.rows.length, 0)
)
watch(
  () => props.results,
  () => {
    page.value = 1
  }
)
const range = computed(() =>
  queryTableRange(
    total.value,
    scrollTop.value,
    viewportHeight.value,
    rowHeight.value,
    headerHeight.value
  )
)
watch(range, value => emit('viewport', value), { immediate: true })

function measure() {
  const element = scroller.value

  if (!element) {
    return
  }

  viewportHeight.value = element.clientHeight
  const dataRows = element.querySelectorAll('tbody tr[data-slot="tr"]')
  // Interior rows avoid the collapsed header/spacer border changing the height estimate.
  const measured = (dataRows[1] ?? dataRows[0])?.getBoundingClientRect().height
  const atEnd =
    element.scrollTop > 0 && element.scrollTop + element.clientHeight >= element.scrollHeight - 2
  const changed = measured && Math.abs(measured - rowHeight.value) > 0.1

  if (changed) {
    rowHeight.value = measured

    if (atEnd) {
      void nextTick(() => {
        element.scrollTop = element.scrollHeight
        scrollTop.value = element.scrollTop
      })
    }
  }

  headerHeight.value = element.querySelector('thead')?.getBoundingClientRect().height ?? 0
  scrollTop.value = element.scrollTop
}

useResizeObserver(scroller, measure)
watch(
  () => [props.results, configuration.value.tableCellHeight, configuration.value.tableShowHeader],
  () => nextTick(measure),
  { flush: 'post' }
)
const rows = computed(() => {
  let start = props.raw
    ? (page.value - 1) * pageSize
    : Math.max(0, range.value.start - (props.storedWindow?.offset ?? 0))
  const size = props.raw
    ? pageSize
    : Math.max(0, range.value.end - Math.max(range.value.start, props.storedWindow?.offset ?? 0))
  const output: QueryResponse['rows'] = []

  for (const result of transformed.value) {
    if (start >= result.rows.length) {
      start -= result.rows.length
      continue
    }

    const end = Math.min(result.rows.length, start + size - output.length)

    for (let index = start; index < end; index++) {
      output.push(result.rows[index]!)
    }

    start = 0

    if (output.length === size) {
      break
    }
  }

  return !props.raw
    && (props.storedWindow || props.results.some(result => queryRowBlocks(result.rows)))
    ? transformResults(
      [
        {
          columns: [...new Set(props.results.flatMap(result => result.columns))],
          rows: output,
          duration: 0,
          truncated: false
        }
      ],
      configuration.value
    )[0]!.rows
    : output
})
const columns = computed(() => {
  const columns = [...new Set(transformed.value.flatMap(result => result.columns))]

  return !props.raw
    && (props.storedWindow || props.results.some(result => queryRowBlocks(result.rows)))
    ? transformResults(
      [
        {
          columns,
          rows: [],
          duration: 0,
          truncated: false
        }
      ],
      configuration.value
    )[0]!.columns
    : columns
})
const tableColumns = computed(() =>
  columns.value
    .filter(key => !fieldAppearance(key, configuration.value).hideViz)
    .map((key) => {
      const appearance = fieldAppearance(key, configuration.value)
      const alignment = appearance.align ?? configuration.value.tableAlign ?? 'auto'
      const style: Record<string, string> = {
        ...(appearance.width
          ? {
              width: appearance.width + 'px',
              minWidth: appearance.width + 'px'
            }
          : {}),
        ...(alignment !== 'auto' ? { textAlign: alignment } : {})
      }

      return {
        id: key,
        header: appearance.displayName || key,
        accessorFn: (row: Record<string, unknown>) => row[key],
        meta: {
          style: {
            th: style,
            td: style
          }
        },
        cell: ({ getValue }: { getValue: () => unknown }) => {
          const value = getValue()

          if (props.raw) {
            const formatted = formatRawQueryCell(value)

            return h(
              'span',
              {
                title: formatted,
                class: 'block px-space-xs font-mono tabular-nums'
              },
              formatted
            )
          }

          const formatted = formatTableCell(key, value, configuration.value)
          const mode = appearance.cellMode ?? configuration.value.tableCellMode
          const settings = fieldMetricOptions(key, configuration.value)
          const color =
            typeof value === 'number' || findValueMapping(value, settings.valueMappings)?.color
              ? metricColor(value, settings)
              : undefined
          const percentage = gaugePercent(value, settings)

          return h(
            'span',
            {
              title: formatted,
              class: 'block rounded-sm px-space-xs',
              style: {
                color: mode === 'color-text' ? color : undefined,
                backgroundColor: mode === 'color-background' && color ? color + '30' : undefined,
                backgroundImage:
                  mode === 'gauge' && color
                    ? `linear-gradient(to right, ${color}40 ${percentage}%, transparent ${percentage}%)`
                    : undefined
              }
            },
            formatted
          )
        }
      }
    })
)
</script>

<template>
  <div
    ref="scroller"
    :aria-busy="loading"
    class="visualization-table min-h-none flex-fill overflow-auto"
    :class="compact ? '' : 'max-h-modal'"
    @scroll.passive="measure"
  >
    <div
      v-if="raw && total > pageSize"
      class="sticky top-none z-overlay flex items-center justify-between gap-space-sm bg-default p-space-sm text-xs text-muted"
    >
      <span>{{ total.toLocaleString(getFormattingLocale()) }} {{ $t('common.rows') }}</span>
      <UPagination
        v-model:page="page"
        :total="total"
        :items-per-page="pageSize"
        size="xs"
        :sibling-count="0"
        :show-edges="false"
      />
    </div>
    <UTable
      :data="rows"
      :columns="tableColumns"
      class="min-w-full"
      :ui="{ root: 'overflow-visible', thead: configuration.tableShowHeader === false ? 'hidden' : '', th: 'bg-default px-space-md py-space-sm text-xs whitespace-nowrap', empty: 'p-none', tr: configuration.tableStriped ? 'even:bg-muted/60' : '', td: 'px-space-md text-xs whitespace-nowrap ' + (configuration.tableCellHeight === 'lg' ? 'py-space-lg' : configuration.tableCellHeight === 'md' ? 'py-space-md' : 'py-space-sm') }"
      sticky
    >
      <template #body-top>
        <tr
          v-if="!raw && range.before > 0"
          aria-hidden="true"
          :style="{ height: range.before + 'px' }"
        >
          <td
            :colspan="Math.max(1, tableColumns.length)"
            class="p-none"
          />
        </tr>
      </template>
      <template #body-bottom>
        <tr
          v-if="!raw && range.after > 0"
          aria-hidden="true"
          :style="{ height: range.after + 'px' }"
        >
          <td
            :colspan="Math.max(1, tableColumns.length)"
            class="p-none"
          />
        </tr>
      </template>
      <template #empty>
        <div
          class="flex items-center justify-center text-sm text-muted"
          :style="storedWindow ? { height: Math.max(1, range.end - range.start) * rowHeight + 'px' } : undefined"
        >
          {{ loading ? $t('queries.loadingInspector') : $t('queries.noData') }}
        </div>
      </template>
    </UTable>
  </div>
</template>
