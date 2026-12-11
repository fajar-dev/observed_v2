<script setup lang="ts">
import { useQueryResultSelection } from '../composables/useQueryResultSelection'
import { useStoredQueryWindow } from '../composables/useStoredQueryWindow'
import type { QueryTableRange } from '../domain/table-window'
import type { QueryResponse } from '#shared/domain/query'
import type { PanelOptions } from '#shared/domain/panel'

const props = defineProps<{
  results: QueryResponse[]
  options: PanelOptions
  compact?: boolean
}>()
const { t } = useLocalization()
const range = ref<QueryTableRange>({
  start: 0,
  end: 40,
  before: 0,
  after: 0
})
const { selected, choices, result } = useQueryResultSelection(() => props.results)
const {
  data: value,
  pending,
  error
} = useStoredQueryWindow(() => result.value?.overview?.snapshotId, range)
</script>

<template>
  <div class="flex min-h-none flex-fill flex-col gap-space-sm">
    <USelect
      v-if="results.length>1"
      v-model="selected"
      :placeholder="t('common.selectFieldValue', { field: t('queries.query') })"
      :aria-label="t('queries.query')"
      :items="choices"
      size="sm"
    />
    <p
      v-if="error"
      class="text-sm text-error"
      role="alert"
    >
      {{ error }}
    </p>
    <QueryResultTable
      v-if="result?.overview?.snapshotId"
      :key="selected"
      :results="value ? [value] : []"
      :options="options"
      :compact="compact"
      :stored-window="{ offset: value?.offset ?? 0, total: value?.pagination?.total ?? result.overview.rowCount }"
      :loading="pending"
      @viewport="range = $event"
    />
    <p
      v-else
      class="text-sm text-muted"
    >
      {{ t('queries.inspectorAwaitingCompletion') }}
    </p>
  </div>
</template>
