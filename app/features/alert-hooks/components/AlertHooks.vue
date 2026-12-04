<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui'
import type { AlertHook } from '#shared/domain/alert-hook'

const { t } = useLocalization()

const {
  hooks,
  loadError,
  status,
  busy,
  error,
  open,
  removeOpen,
  editing,
  testing,
  search,
  filteredHooks,
  form,
  edit,
  save,
  test,
  remove,
  menu,
  change
} = useAlertHooksController()
const { page, limit, total, items: pageItems } = useListPagination(filteredHooks, [search])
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
</script>

<template>
  <section class="space-y-space-md">
    <div class="flex min-w-none flex-wrap items-center gap-space-sm">
      <UInput
        v-model="search"
        size="sm"
        icon="i-lucide-search"
        :placeholder="t('alertHooks.searchAlertHooks')"
        :aria-label="t('alertHooks.searchAlertHooks')"
        class="w-full sm:max-w-search"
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
      :description="t('alertHooks.addAnAlertHookToSendAlertEmails')"
      class="rounded-lg border border-muted bg-default shadow-card py-space-lg"
      size="sm"
      :actions="[{ label: t('alertHooks.addHook'), icon: 'i-lucide-plus', size: 'sm', onClick: () => edit() }]"
    />
    <ContentPanel v-else>
      <UTable
        :data="pageItems"
        :columns="columns"
      >
        <template #name-cell="{ row }">
          <div class="flex min-w-field-sm items-center gap-space-md">
            <div
              class="grid size-control-md shrink-none place-items-center rounded-md bg-muted text-primary"
            >
              <UIcon
                :name="row.original.type === 'email' ? 'i-lucide-mail' : 'i-lucide-send'"
                class="size-icon-md"
              />
            </div>
            <h3
              class="min-w-none truncate text-sm font-semibold text-highlighted"
              :title="row.original.name"
            >
              {{ row.original.name }}
            </h3>
          </div>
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
      </UTable>
    </ContentPanel>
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
