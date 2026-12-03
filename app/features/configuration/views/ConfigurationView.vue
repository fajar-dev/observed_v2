<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui'
import type { DataSource } from '#shared/domain/data-source'

const smtpAccounts = useTemplateRef('smtpAccounts')
const tab = useConfigurationNavigation()
const {
  sources,
  loadError,
  status,
  busy,
  error,
  removeOpen,
  editing,
  testing,
  connectionStatus,
  search,
  filteredSources,
  edit,
  test,
  remove
} = provideDataSourceManagement()

const { page, limit, total, items: pageItems } = useListPagination(filteredSources, [search, tab])

const columns: TableColumn<DataSource>[] = [
  {
    accessorKey: 'name',
    header: 'Data source'
  },
  {
    id: 'connection',
    header: 'Connection'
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

function menu(source: DataSource) {
  return [
    {
      label: 'Edit',
      icon: 'i-lucide-pencil',
      onSelect: () => edit(source)
    },
    {
      label: 'Remove',
      icon: 'i-lucide-trash-2',
      color: 'error' as const,
      onSelect: () => {
        editing.value = source
        error.value = ''
        removeOpen.value = true
      }
    }
  ]
}

useErrorToast(loadError, 'Could not load configuration')
</script>

<template>
  <ApplicationPage
    icon="i-lucide-settings-2"
    title="Configuration"
    description="Connect InfluxDB and manage SMTP accounts."
  >
    <template #actions>
      <UButton
        v-if="tab === 'data-sources'"
        size="sm"
        label="Add data source"
        icon="i-lucide-plus"
        @click="edit()"
      />
      <UButton
        v-else
        size="sm"
        label="Add SMTP account"
        icon="i-lucide-plus"
        @click="smtpAccounts?.create()"
      />
    </template>
    <UTabs
      v-model="tab"
      :items="[{ label: 'Data sources', value: 'data-sources', icon: 'i-lucide-database' }, { label: 'SMTP accounts', value: 'smtp-accounts', icon: 'i-lucide-mail' }]"
      :content="false"
    />
    <template v-if="tab === 'data-sources'">
      <div class="flex min-w-none flex-wrap items-center gap-space-sm">
        <UInput
          v-model="search"
          size="sm"
          icon="i-lucide-search"
          placeholder="Search data sources"
          aria-label="Search data sources"
          class="w-full sm:max-w-search"
        />
      </div>
      <USkeleton
        v-if="status === 'pending' && !sources.length"
        class="h-field-sm"
      />
      <UEmpty
        v-else-if="!sources.length && !loadError"
        variant="naked"
        icon="i-lucide-database"
        title="Connect your first InfluxDB"
        description="Connect InfluxDB to query metrics and build dashboards."
        size="sm"
        class="rounded-lg border border-muted bg-default shadow-card py-space-lg"
        :actions="[{ label: 'Add data source', icon: 'i-lucide-plus', size: 'sm', onClick: () => edit() }]"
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
                  name="i-lucide-database"
                  class="size-icon-md"
                />
              </div>
              <UButton
                color="neutral"
                variant="link"
                :aria-label="row.original.name"
                class="min-w-none justify-start p-none text-left"
                @click="edit(row.original)"
              >
                <span class="min-w-none">
                  <span
                    class="block truncate text-sm font-medium text-highlighted"
                  >{{ row.original.name }}</span>
                  <span class="mt-space-xs block text-xs text-dimmed">InfluxDB ·
                    {{ row.original.queryLanguage === 'flux' ? 'Flux' : 'InfluxQL' }}</span>
                </span>
              </UButton>
            </div>
          </template>
          <template #connection-cell="{ row }">
            <div class="min-w-field-sm text-xs text-muted">
              <p>{{ row.original.url }}</p>
              <p class="mt-space-xs text-dimmed">
                {{ row.original.database }}
              </p>
            </div>
          </template>
          <template #actions-cell="{ row }">
            <div class="flex flex-wrap items-center justify-end gap-space-sm">
              <UBadge
                v-if="connectionStatus[row.original.id]"
                :label="connectionStatus[row.original.id]?.label"
                :color="connectionStatus[row.original.id]?.ok ? 'success' : 'error'"
                variant="soft"
                class="max-w-field"
              />
              <UTooltip text="Test connection">
                <UButton
                  size="sm"
                  icon="i-lucide-plug"
                  aria-label="Test connection"
                  color="neutral"
                  variant="ghost"
                  :disabled="!!testing || busy"
                  :loading="testing === row.original.id"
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
                  aria-label="Data source actions"
                  color="neutral"
                  variant="ghost"
                  :disabled="busy"
                />
              </UDropdownMenu>
            </div>
          </template>
          <template #empty>
            No data sources match your search.
          </template>
        </UTable>
      </ContentPanel>
      <ListPagination
        v-model:page="page"
        v-model:limit="limit"
        :total="total"
      />
    </template>
    <SmtpAccounts
      v-else
      ref="smtpAccounts"
    />
    <DataSourceEditor />
    <ConfirmDeleteDialog
      v-model:open="removeOpen"
      resource="data source"
      :label="editing?.name ?? 'data source'"
      :loading="busy"
      :error="error"
      @confirm="remove"
    />
  </ApplicationPage>
</template>
