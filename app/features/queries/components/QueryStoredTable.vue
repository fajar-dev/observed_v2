<script setup lang="ts">
import { useQueryResultSelection } from '../composables/useQueryResultSelection'
import { useStoredQueryPage } from '../composables/useStoredQueryPage'
import { transformResults } from '../domain/time-series'
import type { QueryResponse } from '#shared/domain/query'
import type { PanelOptions } from '#shared/domain/panel'

const props = defineProps<{
  results: QueryResponse[]
  options: PanelOptions
  compact?: boolean
}>()
const { t } = useLocalization()
const page = ref(1)
const { selected, choices, result } = useQueryResultSelection(() => props.results)
const {
  data: value,
  pending,
  error
} = useStoredQueryPage(() => result.value?.overview?.snapshotId, page)
const displayed = computed(() =>
  value.value ? transformResults([value.value], props.options) : []
)
</script>

<template>
  <div class="flex min-h-none flex-fill flex-col gap-space-sm">
    <USelect
      v-if="results.length>1"
      v-model="selected"
      :items="choices"
      size="sm"
    />
    <p
      v-if="pending"
      class="text-sm text-muted"
      role="status"
    >
      {{ t('queries.loadingInspector') }}
    </p>
    <p
      v-else-if="error"
      class="text-sm text-error"
    >
      {{ error }}
    </p>
    <template v-else-if="value">
      <UPagination
        v-model:page="page"
        :total="value.pagination?.total??0"
        :items-per-page="100"
        size="sm"
      />
      <QueryResultTable
        :results="displayed"
        :options="options"
        :compact="compact"
      />
    </template>
    <p
      v-else
      class="text-sm text-muted"
    >
      {{ t('queries.inspectorAwaitingCompletion') }}
    </p>
  </div>
</template>
