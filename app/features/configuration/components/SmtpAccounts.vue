<script setup lang="ts">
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
defineExpose({ create: () => edit() })
useErrorToast(() => loadError.value || (!open.value && !removeOpen.value ? error.value : ''))
</script>

<template>
  <section class="space-y-space-md">
    <div class="toolbar">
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
      description="Add an SMTP account to send alert emails."
      class="surface py-space-lg"
      size="sm"
      :actions="[{ label: 'Add SMTP account', icon: 'i-lucide-plus', size: 'sm', onClick: () => edit() }]"
    />
    <ContentPanel
      v-else
      list
    >
      <ContentRow heading>
        SMTP account
        <template #details>
          Connection and sender
        </template>
        <template #actions>
          Actions
        </template>
      </ContentRow>
      <ContentRow
        v-for="account in pageItems"
        :key="account.id"
      >
        <div
          class="grid size-control-md shrink-none place-items-center rounded-md border border-default bg-muted text-primary"
        >
          <UIcon
            name="i-lucide-mail"
            class="size-icon-md"
          />
        </div>
        <h3
          class="min-w-none truncate text-sm font-semibold text-highlighted"
          :title="account.name"
        >
          {{ account.name }}
        </h3>
        <template #details>
          <p>
            {{ account.host }}:{{ account.port }} ·
            {{ account.security === 'none' ? 'No encryption' : account.security.toUpperCase() }}
          </p>
          <p class="mt-space-xs text-dimmed">
            {{ account.fromAddress }}
          </p>
        </template>
        <template #actions>
          <UTooltip text="Test connection">
            <UButton
              size="sm"
              icon="i-lucide-plug"
              aria-label="Test SMTP connection"
              color="neutral"
              variant="ghost"
              :loading="testing === account.id"
              :disabled="busy || !!testing"
              @click="test(account)"
            />
          </UTooltip>
          <UDropdownMenu
            :items="menu(account)"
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
        </template>
      </ContentRow>
      <p
        v-if="!filteredAccounts.length"
        class="px-space-lg py-space-md text-sm text-muted"
      >
        No SMTP accounts match your search.
      </p>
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
