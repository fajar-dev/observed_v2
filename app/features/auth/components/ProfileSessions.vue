<script setup lang="ts">
import { formatDateTime } from '~/shared/utils/date-time'

import type { TableColumn } from '@nuxt/ui'
import type { AuthSession } from '#shared/domain/auth'

const props = defineProps<{
  sessions: AuthSession[]
  busy?: boolean
  loading?: boolean
}>()
defineEmits<{ revoke: [session: AuthSession] }>()
const columns: TableColumn<AuthSession>[] = [
  {
    accessorKey: 'userAgent',
    header: 'Session'
  },
  {
    accessorKey: 'createdAt',
    header: 'Started'
  },
  {
    id: 'actions',
    header: 'Actions',
    meta: {
      class: {
        th: 'text-right',
        td: 'text-right'
      }
    }
  }
]
const page = ref(1)
const pageSize = 10
const ordered = computed(() =>
  [...props.sessions].sort(
    (a, b) => Number(b.current) - Number(a.current) || b.createdAt.localeCompare(a.createdAt)
  )
)
const visible = computed(() =>
  ordered.value.slice((page.value - 1) * pageSize, page.value * pageSize)
)
watch(
  () => props.sessions.length,
  (total) => {
    page.value = Math.min(page.value, Math.max(1, Math.ceil(total / pageSize)))
  }
)
</script>

<template>
  <ContentPanel
    title="Active sessions"
    role="region"
    aria-label="Active sessions"
  >
    <USkeleton
      v-if="loading"
      class="m-space-lg h-compact"
    />
    <UEmpty
      v-else-if="!sessions.length"
      title="No active sessions"
      description="Your signed-in browsers appear here."
      icon="i-lucide-monitor"
      variant="naked"
      class="p-space-lg"
    />
    <UTable
      v-else
      :data="visible"
      :columns="columns"
    >
      <template #userAgent-cell="{ row }">
        <div class="min-w-field-sm">
          <p class="text-sm font-medium">
            {{ row.original.current ? 'This session' : 'Browser session' }}
          </p>
          <p
            :title="row.original.userAgent"
            class="mt-space-xs max-w-summary truncate text-xs text-muted"
          >
            {{ row.original.userAgent }}
          </p>
        </div>
      </template>
      <template #createdAt-cell="{ row }">
        {{ formatDateTime(row.original.createdAt) }}
      </template>
      <template #actions-cell="{ row }">
        <UButton
          label="Revoke"
          size="sm"
          color="neutral"
          variant="soft"
          :disabled="busy"
          @click="$emit('revoke', row.original)"
        />
      </template>
    </UTable>
    <template
      v-if="sessions.length > pageSize"
      #footer
    >
      <div class="flex flex-wrap items-center justify-between gap-space-md">
        <p class="text-xs text-muted">
          {{ (page - 1) * pageSize + 1 }}–{{ Math.min(page * pageSize, sessions.length) }} of
          {{ sessions.length }} sessions
        </p>
        <UPagination
          v-model:page="page"
          :total="sessions.length"
          :items-per-page="pageSize"
          :sibling-count="0"
          :ui="{ first: 'hidden', last: 'hidden' }"
          :disabled="busy"
          size="xs"
          variant="ghost"
          active-variant="solid"
          aria-label="Session pages"
        />
      </div>
    </template>
  </ContentPanel>
</template>
