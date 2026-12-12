<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui'
import type { AuthProviderSummary } from '#shared/domain/auth-provider'

const { translate } = useLocalization()
const {
  data,
  status,
  error: loadError,
  search,
  page,
  limit,
  total,
  busy,
  open,
  editing,
  form,
  edit,
  save
} = useAuthProviders()
const columns = computed<TableColumn<AuthProviderSummary>[]>(() => [
  {
    accessorKey: 'name',
    header: translate('Provider')
  },
  {
    id: 'status',
    header: translate('Status')
  },
  {
    id: 'signup',
    header: translate('New accounts')
  },
  {
    id: 'actions',
    header: translate('Actions'),
    meta: {
      class: {
        th: 'text-right',
        td: 'text-right'
      }
    }
  }
])

function menu(provider: AuthProviderSummary) {
  return [
    {
      label: translate('Edit'),
      icon: 'i-lucide-pencil',
      onSelect: () => edit(provider)
    }
  ]
}

const view = ref('list')
</script>

<template>
  <section class="space-y-space-lg">
    <div class="flex min-w-none flex-wrap items-center gap-space-sm">
      <CollectionSearch
        v-model="search"
        :label="translate('Search providers')"
      />
      <ViewToggle
        v-model="view"
        class="ms-auto"
      />
    </div>
    <USkeleton
      v-if="status==='pending'&&!data.length"
      class="h-field-sm"
    />
    <CollectionRecords
      v-else-if="!loadError"
      :view="view"
      :data="data"
      :columns="columns"
    >
      <template #name-cell="{ row }">
        <TableRecord
          :title="row.original.name"
          :description="row.original.callbackUrl"
          clickable
          @select="edit(row.original)"
        />
      </template>
      <template #status-cell="{ row }">
        <UBadge
          :label="row.original.enabled?translate('Enabled'):translate('Disabled')"
          :color="row.original.enabled?'success':'neutral'"
          variant="soft"
        />
      </template>
      <template #signup-cell="{ row }">
        {{ row.original.allowSignup?translate('Viewer accounts allowed'):translate('Linked accounts only') }}
      </template>
      <template #actions-cell="{ row }">
        <UDropdownMenu
          :items="menu(row.original)"
          :content="{ align: 'end' }"
        >
          <UButton
            :aria-label="translate('Provider actions')"
            icon="i-lucide-ellipsis-vertical"
            color="neutral"
            variant="ghost"
            size="sm"
            :disabled="busy"
          />
        </UDropdownMenu>
      </template>
      <template #empty>
        {{ translate('No providers match your search') }}
      </template>
    </CollectionRecords>
    <ListPagination
      v-model:page="page"
      v-model:limit="limit"
      :total="total"
    />
    <AuthProviderEditor
      v-model:open="open"
      v-model="form"
      :editing="editing"
      :busy="busy"
      @save="save"
    />
  </section>
</template>
