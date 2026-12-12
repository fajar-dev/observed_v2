<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui'
import type { AlertHook } from '#shared/domain/alert-hook'

const { t } = useLocalization()

const {
  hooks,
  type,
  loadError,
  status,
  busy,
  error,
  open,
  removeOpen,
  editing,
  testing,
  search,
  page,
  limit,
  total,
  form,
  edit,
  save,
  test,
  remove,
  menu,
  change
} = useAlertHooksController()
const columns: TableColumn<AlertHook>[] = [
  {
    accessorKey: 'name',
    get header() {
      return t('alertHooks.alertHook')
    }
  },
  {
    id: 'connection',
    get header() {
      return t('alertHooks.destinations')
    }
  },
  {
    id: 'actions',
    get header() {
      return t('alertHooks.actions')
    },
    meta: {
      class: {
        th: 'text-right',
        td: 'text-right'
      }
    }
  }
]
defineExpose({ create: () => edit() })
useErrorToast(() => loadError.value || (!open.value && !removeOpen.value ? error.value : ''))
const view = ref('list')
</script>

<template>
  <section class="space-y-space-lg">
    <div class="flex min-w-none flex-wrap items-center gap-space-sm">
      <CollectionSearch
        v-model="search"
        :label="t('alertHooks.searchAlertHooks')"
      />
      <USelect
        v-model="type"
        :items="[{ label: t('alertHooks.allHooks'), value: 'all' }, { label: 'Email', value: 'email' }, { label: 'Telegram', value: 'telegram' }]"
        :aria-label="t('alertHooks.filterByType')"
        size="sm"
      />
      <ViewToggle
        v-model="view"
        class="ms-auto"
      />
    </div>
    <USkeleton
      v-if="status === 'pending' && !hooks.length"
      class="h-compact"
    />
    <UEmpty
      v-else-if="!hooks.length && !loadError"
      variant="naked"
      icon="i-lucide-webhook"
      :title="t('alertHooks.noAlertHooks')"
      role="region"
      :aria-label="t('alertHooks.noAlertHooks')"
      :description="search || type !== 'all' ? t('alertHooks.noAlertHooksMatchYourSearch') : t('alertHooks.addAnAlertHookToSendAlertEmails')"
      class="rounded-lg border border-muted bg-default shadow-card py-space-lg"
      size="sm"
      :actions="search || type !== 'all' ? [] : [{ label: t('alertHooks.addHook'), icon: 'i-lucide-plus', size: 'sm', onClick: () => edit() }]"
    />
    <CollectionRecords
      v-else
      :view="view"
      :data="hooks"
      :columns="columns"
    >
      <template #name-cell="{ row }">
        <TableRecord
          :title="row.original.name"
          :description="row.original.type === 'email' ? 'Email' : 'Telegram'"
        />
      </template>
      <template #connection-cell="{ row }">
        <div class="min-w-field-sm text-xs text-muted">
          <p>{{ row.original.type === 'email' ? 'Email' : 'Telegram' }}</p>
          <p class="mt-space-xs break-words text-dimmed">
            {{ row.original.type === 'email' ? row.original.recipients.join(', ') || t('alertHooks.needsRecipients') : row.original.chatIds.join(', ') }}
          </p>
        </div>
      </template>
      <template #actions-cell="{ row }">
        <div class="flex items-center justify-end gap-space-sm">
          <UTooltip :text="t('alertHooks.testConnection')">
            <UButton
              size="sm"
              icon="i-lucide-plug"
              :aria-label="t('alertHooks.testConnection')"
              color="neutral"
              variant="ghost"
              :loading="testing === row.original.id"
              :disabled="busy || !!testing"
              @click="test(row.original)"
            />
          </UTooltip>
          <UDropdownMenu
            :items="menu(row.original)"
            :content="{ align: 'end' }"
          >
            <UButton
              size="sm"
              icon="i-lucide-ellipsis-vertical"
              :aria-label="t('alertHooks.alertHookActions')"
              color="neutral"
              variant="ghost"
              :disabled="busy"
            />
          </UDropdownMenu>
        </div>
      </template>
      <template #empty>
        {{ t('alertHooks.noAlertHooksMatchYourSearch') }}
      </template>
    </CollectionRecords>
    <ListPagination
      v-model:page="page"
      v-model:limit="limit"
      :total="total"
    />
    <AlertHookEditor
      v-model:open="open"
      :hook="editing"
      :state="form"
      :busy="busy"
      :error="error"
      @save="save"
      @change="change"
    />
    <ConfirmDeleteDialog
      v-model:open="removeOpen"
      resource="Alert Hook"
      :label="editing?.name ?? t('alertHooks.alertHook')"
      :loading="busy"
      :error="error"
      @confirm="remove"
    />
  </section>
</template>
