<script setup lang="ts">
import { formatDateTime } from '~/shared/utils/date-time'

import type { TableColumn } from '@nuxt/ui'
import type { AuthSession } from '#shared/domain/auth'

const { t } = useLocalization()

const props = defineProps<{
  sessions: AuthSession[]
  busy?: boolean
  loading?: boolean
}>()
defineEmits<{ revoke: [session: AuthSession] }>()
const columns: TableColumn<AuthSession>[] = [
  {
    accessorKey: 'userAgent',
    get header() {
      return t('auth.session')
    }
  },
  {
    accessorKey: 'createdAt',
    get header() {
      return t('auth.started')
    }
  },
  {
    id: 'actions',
    get header() {
      return t('auth.actions')
    },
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
    :title="t('auth.activeSessions')"
    role="region"
    :aria-label="t('auth.activeSessions')"
  >
    <USkeleton
      v-if="loading"
      class="m-space-lg h-compact"
    />
    <UEmpty
      v-else-if="!sessions.length"
      :title="t('auth.noActiveSessions')"
      :description="t('auth.yourSignedInBrowsersAppearHere')"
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
            {{ row.original.current ? t('auth.thisSession') : t('auth.browserSession') }}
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
          :label="t('auth.revoke')"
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
          {{ (page - 1) * pageSize + 1 }}–{{ Math.min(page * pageSize, sessions.length) }}
          {{ t('common.of') }} {{ sessions.length }} {{ t('common.sessions') }}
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
          :aria-label="t('auth.sessionPages')"
        />
      </div>
    </template>
  </ContentPanel>
</template>
