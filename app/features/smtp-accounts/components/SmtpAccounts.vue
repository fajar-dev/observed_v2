<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui'
import type { SmtpAccount } from '#shared/domain/smtp-account'

const { t } = useLocalization()

const {
  accounts,
  loadError,
  status,
  busy,
  error,
  open,
  removeOpen,
  editing,
  testing,
  search,
  filteredAccounts,
  form,
  edit,
  save,
  test,
  remove,
  menu
} = useSmtpAccountsController()
const { page, limit, total, items: pageItems } = useListPagination(filteredAccounts, [search])
const columns: TableColumn<SmtpAccount>[] = [
  {
    accessorKey: 'name',
    get header() {
      return t('smtpAccounts.smtpAccount')
    }
  },
  {
    id: 'connection',
    get header() {
      return t('smtpAccounts.connectionAndSender')
    }
  },
  {
    id: 'actions',
    get header() {
      return t('smtpAccounts.actions')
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
        :placeholder="t('smtpAccounts.searchSmtpAccounts')"
        :aria-label="t('smtpAccounts.searchSmtpAccounts')"
        class="w-full sm:max-w-search"
      />
    </div>
    <USkeleton
      v-if="status === 'pending' && !accounts.length"
      class="h-compact"
    />
    <UEmpty
      v-else-if="!accounts.length && !loadError"
      variant="naked"
      icon="i-lucide-mail"
      :title="t('smtpAccounts.noSmtpAccounts')"
      role="region"
      :aria-label="t('smtpAccounts.noSmtpAccounts')"
      :description="t('smtpAccounts.addAnSmtpAccountToSendAlertEmails')"
      class="rounded-lg border border-muted bg-default shadow-card py-space-lg"
      size="sm"
      :actions="[{ label: 'Add SMTP account', icon: 'i-lucide-plus', size: 'sm', onClick: () => edit() }]"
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
                name="i-lucide-mail"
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
            <p>
              {{ row.original.host }}:{{ row.original.port }} ·
              {{ row.original.security === 'none' ? t('smtpAccounts.noEncryption') : row.original.security.toUpperCase() }}
            </p>
            <p class="mt-space-xs text-dimmed">
              {{ row.original.fromAddress }}
            </p>
          </div>
        </template>
        <template #actions-cell="{ row }">
          <div class="flex items-center justify-end gap-space-sm">
            <UTooltip :text="t('smtpAccounts.testConnection')">
              <UButton
                size="sm"
                icon="i-lucide-plug"
                :aria-label="t('smtpAccounts.testSmtpConnection')"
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
                :aria-label="t('smtpAccounts.smtpAccountActions')"
                color="neutral"
                variant="ghost"
                :disabled="busy"
              />
            </UDropdownMenu>
          </div>
        </template>
        <template #empty>
          {{ t('smtpAccounts.noSmtpAccountsMatchYourSearch') }}
        </template>
      </UTable>
    </ContentPanel>
    <ListPagination
      v-model:page="page"
      v-model:limit="limit"
      :total="total"
    />
    <SmtpAccountEditor
      v-model:open="open"
      :account="editing"
      :state="form"
      :busy="busy"
      :error="error"
      @save="save"
      @change="Object.assign(form, $event)"
    />
    <ConfirmDeleteDialog
      v-model:open="removeOpen"
      resource="SMTP account"
      :label="editing?.name ?? t('smtpAccounts.smtpAccount')"
      :loading="busy"
      :error="error"
      @confirm="remove"
    />
  </section>
</template>
