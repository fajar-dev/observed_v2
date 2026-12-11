<script setup lang="ts">
import { useQueryResultSelection } from '../composables/useQueryResultSelection'
import { useStoredQueryPage } from '../composables/useStoredQueryPage'
import type { QueryResponse } from '#shared/domain/query'

const { t } = useLocalization()

const props = defineProps<{
  results: QueryResponse[]
  queries: string[]
  loading?: boolean
}>()
const apiRequest = useApiRequest()
const page = ref(1)
const { selected, choices, result: selectedResult } = useQueryResultSelection(() => props.results)
const snapshotId = computed(() => selectedResult.value?.overview?.snapshotId)
const open = defineModel<boolean>('open', { required: true })
const tab = ref('stats')
const {
  data: raw,
  pending,
  error: loadError
} = useStoredQueryPage(
  () => snapshotId.value,
  page,
  () => open.value && ['json', 'data'].includes(tab.value)
)
const dataResults = computed(() =>
  raw.value
    ? [raw.value]
    : selectedResult.value && !selectedResult.value.overview
      ? [selectedResult.value]
      : []
)
const jsonPreview = computed(() =>
  dataResults.value.map(result => ({
    ...result,
    rows: result.rows.slice(0, 100),
    ...(result.rows.length > 100
      ? {
          previewRows: 100,
          totalRows: result.rows.length
        }
      : {})
  }))
)

async function exportCsv() {
  if (!props.results.some(result => result.overview)) {
    downloadQueryCsv(selectedResult.value ? [selectedResult.value] : [])
  } else if (snapshotId.value) {
    const stream = await apiRequest<ReadableStream<Uint8Array>>(
      'queries/results/' + snapshotId.value,
      {
        responseType: 'stream',
        query: { format: 'csv' }
      }
    )
    downloadBlob('query-results.csv', await new Response(stream).blob())
  }
}
</script>

<template>
  <USlideover
    v-model:open="open"
    :title="t('queries.queryInspector')"
    :ui="{ content: 'sm:max-w-modal' }"
  >
    <template #body>
      <UTabs
        v-model="tab"
        :content="false"
        :items="[{ label: t('queries.stats'), value: 'stats' }, { label: t('queries.query'), value: 'query' }, { label: 'JSON', value: 'json' }, { label: t('queries.data'), value: 'data' }]"
      />
      <USelect
        v-if="results.length > 1 && (tab === 'data' || tab === 'json')"
        v-model="selected"
        :placeholder="t('common.selectFieldValue', { field: t('queries.query') })"
        :aria-label="t('queries.query')"
        :items="choices"
        class="mt-space-md w-full"
      />
      <div
        v-if="pending"
        role="status"
        class="mt-space-lg text-sm text-muted"
      >
        {{ t('queries.loadingInspector') }}
      </div>
      <p
        v-else-if="loadError"
        class="mt-space-lg text-sm text-error"
      >
        {{ loadError }}
      </p>
      <div
        v-else
        class="mt-space-lg space-y-space-lg text-sm"
      >
        <dl
          v-if="tab === 'stats'"
          class="space-y-space-lg"
        >
          <div class="flex justify-between border-b border-default pb-space-md">
            <dt class="text-muted">
              {{ t('queries.totalQueryTime') }}
            </dt><dd>
              {{ results.reduce((sum, result) => sum + result.duration, 0) }}
              {{ t('common.ms') }}
            </dd>
          </div>
          <div class="flex justify-between border-b border-default pb-space-md">
            <dt class="text-muted">
              {{ t('queries.rowsReturned') }}
            </dt><dd>
              {{ results.reduce((sum, result) => sum + (result.overview?.rowCount ?? result.rows.length), 0).toLocaleString(getFormattingLocale()) }}
            </dd>
          </div>
          <div class="flex justify-between border-b border-default pb-space-md">
            <dt class="text-muted">
              {{ t('queries.queries') }}
            </dt><dd>{{ results.length }} / {{ queries.length }}</dd>
          </div>
          <div class="flex justify-between border-b border-default pb-space-md">
            <dt class="text-muted">
              {{ t('queries.partialResult') }}
            </dt><dd>
              {{ results.some(result => result.truncated) ? t('queries.yes') : t('queries.no') }}
            </dd>
          </div>
          <div
            v-if="results.some(result => result.rowLimit)"
            class="flex justify-between border-b border-default pb-space-md"
          >
            <dt class="text-muted">
              {{ t('queries.rowLimitPerQuery') }}
            </dt>
            <dd>
              {{ Math.max(...results.map(result => result.rowLimit ?? 0)).toLocaleString(getFormattingLocale()) }}
            </dd>
          </div>
        </dl>
        <div
          v-else-if="tab === 'query'"
          class="space-y-space-md"
        >
          <pre
            v-for="(query, index) in queries"
            :key="index"
            class="overflow-auto rounded-md bg-muted p-space-lg font-mono text-xs leading-relaxed whitespace-pre-wrap"
          >{{ query }}</pre>
        </div>
        <pre
          v-else-if="tab === 'json' && dataResults.length"
          class="max-h-overlay overflow-auto rounded-md bg-muted p-space-lg font-mono text-xs"
        >{{ JSON.stringify(jsonPreview, null, 2) }}</pre>
        <template v-else-if="tab === 'data' && dataResults.length">
          <UPagination
            v-if="raw?.pagination && raw.pagination.total > 100"
            v-model:page="page"
            :items-per-page="100"
            :total="raw.pagination.total"
            size="sm"
            class="mb-space-md"
          />
          <UButton
            size="sm"
            :label="t('queries.downloadCsv')"
            icon="i-lucide-download"
            color="neutral"
            variant="soft"
            :disabled="!results.length"
            class="mb-space-lg"
            @click="exportCsv()"
          />
          <QueryVisualization
            :results="dataResults"
            type="table"
            raw
          />
        </template>
        <p
          v-else
          class="text-muted"
        >
          {{ t('queries.inspectorAwaitingCompletion') }}
        </p>
      </div>
    </template>
  </USlideover>
</template>
