<script setup lang="ts">
import { defaultCollectionLimit } from '#shared/domain/collection'
import { formatDateTime } from '~/shared/utils/date-time'

import type { TableColumn } from '@nuxt/ui'
import type { AuthSession } from '#shared/domain/auth'

const { t } = useLocalization()

defineProps<{
  sessions: AuthSession[]
  total: number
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
const page = defineModel<number>('page', { required: true })
const pageSize = defaultCollectionLimit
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
      :data="sessions"
      :columns="columns"
    >
      <template #userAgent-cell="{ row }">
        <TableRecord
          :title="row.original.current ? t('auth.thisSession') : t('auth.browserSession')"
          :description="row.original.userAgent"
        />
      </template>
      <template #createdAt-cell="{ row }">
        <span
          class="whitespace-nowrap text-xs text-muted"
        >{{ formatDateTime(row.original.createdAt) }}</span>
      </template>
      <template #actions-cell="{ row }">
        <UButton
          :label="t('auth.revoke')"
          size="sm"
          color="error"
          variant="soft"
          :disabled="busy"
          @click="$emit('revoke', row.original)"
        />
      </template>
    </UTable>
    <template
      v-if="total > pageSize"
      #footer
    >
      <div class="flex flex-wrap items-center justify-between gap-space-md">
        <p class="text-xs text-muted">
          {{ (page - 1) * pageSize + 1 }}–{{ Math.min(page * pageSize, total) }}
          {{ t('common.of') }} {{ total }} {{ t('common.sessions') }}
        </p>
        <UPagination
          v-model:page="page"
          :total="total"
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
