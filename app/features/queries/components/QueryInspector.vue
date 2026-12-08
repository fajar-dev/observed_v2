<script setup lang="ts">
import type { QueryResponse } from '#shared/domain/query'

const { t } = useLocalization()

defineProps<{
  results: QueryResponse[]
  queries: string[]
  loading?: boolean
}>()
const activity = useActivityEvents()

function exportCsv(results: QueryResponse[]) {
  downloadQueryCsv(results)
  activity.record('exportCsv')
}

const open = defineModel<boolean>('open', { required: true })
const tab = ref('stats')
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
      <div class="mt-space-lg space-y-space-lg text-sm">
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
              {{ results.reduce((sum, result) => sum + result.rows.length, 0).toLocaleString(getFormattingLocale()) }}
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
          v-else-if="tab === 'json'"
          class="max-h-overlay overflow-auto rounded-md bg-muted p-space-lg font-mono text-xs"
        >{{ JSON.stringify(results, null, 2) }}</pre>
        <template v-else>
          <UButton
            size="sm"
            :label="t('queries.downloadCsv')"
            icon="i-lucide-download"
            color="neutral"
            variant="soft"
            :disabled="!results.length"
            class="mb-space-lg"
            @click="exportCsv(results)"
          />
          <QueryVisualization
            :results="results"
            type="table"
            raw
          />
        </template>
      </div>
    </template>
  </USlideover>
</template>
