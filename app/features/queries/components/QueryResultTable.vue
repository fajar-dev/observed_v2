<script setup lang="ts">
import type { PanelOptions } from '#shared/domain/panel'
import type { QueryResponse } from '#shared/domain/query'
import { formatRawQueryCell } from '~/features/queries/domain/query-result'
import { findValueMapping } from '#shared/utils/value-mappings'
import { gaugePercent } from '~/features/queries/utils/metric-geometry'
import { fieldAppearance, fieldMetricOptions } from '~/features/queries/domain/field-appearance'
import { formatTableCell, metricColor } from '~/features/queries/domain/metric-format'

const props = defineProps<{
  results: QueryResponse[]
  options: PanelOptions
  compact?: boolean
  raw?: boolean
}>()
const tableViewport = useTemplateRef<HTMLDivElement>('tableViewport')
const configuration = computed(() => props.options)
const transformed = computed(() => props.results)
const rows = computed(() => transformed.value.flatMap(result => result.rows))
const tableVirtualization = computed(() =>
  rows.value.length > 500
    ? {
        getScrollElement: () => tableViewport.value ?? null,
        estimateSize:
          configuration.value.tableCellHeight === 'lg'
            ? 60
            : configuration.value.tableCellHeight === 'md'
              ? 44
              : 36,
        overscan: 12
      }
    : false
)
const columns = computed(() => [...new Set(transformed.value.flatMap(result => result.columns))])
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
    ref="tableViewport"
    class="visualization-table min-h-none flex-fill overflow-auto"
    :class="compact ? '' : 'max-h-modal'"
  >
    <UTable
      :data="rows"
      :virtualize="tableVirtualization"
      :columns="tableColumns"
      class="min-w-full"
      :ui="{ root: 'overflow-visible', thead: configuration.tableShowHeader === false ? 'hidden' : '', th: 'bg-default px-space-md py-space-sm text-xs whitespace-nowrap', tr: configuration.tableStriped ? 'even:bg-muted/60' : '', td: 'px-space-md text-xs whitespace-nowrap ' + (configuration.tableCellHeight === 'lg' ? 'py-space-lg' : configuration.tableCellHeight === 'md' ? 'py-space-md' : 'py-space-sm') }"
      sticky
    />
  </div>
</template>
