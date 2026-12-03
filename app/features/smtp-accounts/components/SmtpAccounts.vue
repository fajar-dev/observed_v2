<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui'
import type { SmtpAccount } from '#shared/domain/smtp-account'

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
    header: 'SMTP account'
  },
  {
    id: 'connection',
    header: 'Connection and sender'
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
        placeholder="Search SMTP accounts"
        aria-label="Search SMTP accounts"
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
      title="No SMTP accounts"
      role="region"
      aria-label="No SMTP accounts"
      description="Add an SMTP account to send alert emails."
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
              {{ row.original.security === 'none' ? 'No encryption' : row.original.security.toUpperCase() }}
            </p>
            <p class="mt-space-xs text-dimmed">
              {{ row.original.fromAddress }}
            </p>
          </div>
        </template>
        <template #actions-cell="{ row }">
          <div class="flex items-center justify-end gap-space-sm">
            <UTooltip text="Test connection">
              <UButton
                size="sm"
                icon="i-lucide-plug"
                aria-label="Test SMTP connection"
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
                aria-label="SMTP account actions"
                color="neutral"
                variant="ghost"
                :disabled="busy"
              />
            </UDropdownMenu>
          </div>
        </template>
        <template #empty>
          No SMTP accounts match your search.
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
      :label="editing?.name ?? 'SMTP account'"
      :loading="busy"
      :error="error"
      @confirm="remove"
    />
  </section>
</template>
