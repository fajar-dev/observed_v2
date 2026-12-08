<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui'
import type { DataSource } from '#shared/domain/data-source'

const { t } = useLocalization()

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
  page,
  limit,
  total,
  edit,
  test,
  remove
} = provideDataSourceManagement()

const columns: TableColumn<DataSource>[] = [
  {
    accessorKey: 'name',
    get header() {
      return t('settings.dataSource')
    }
  },
  {
    id: 'connection',
    get header() {
      return t('settings.connection')
    }
  },
  {
    id: 'actions',
    get header() {
      return t('settings.actions')
    },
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
      get label() {
        return t('settings.edit')
      },
      icon: 'i-lucide-pencil',
      onSelect: () => edit(source)
    },
    {
      get label() {
        return t('settings.remove')
      },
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

defineExpose({ create: () => edit() })

useErrorToast(loadError, () => t('settings.couldNotLoadSettings'))
</script>

<template>
  <section class="space-y-space-lg">
    <div class="flex min-w-none flex-wrap items-center gap-space-sm">
      <UInput
        v-model="search"
        size="sm"
        icon="i-lucide-search"
        :placeholder="t('settings.searchDataSources')"
        :aria-label="t('settings.searchDataSources')"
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
      :title="t('settings.connectYourFirstInfluxdb')"
      :description="t('settings.connectInfluxdbToQueryMetricsAndBuildDashboards')"
      size="sm"
      class="rounded-lg border border-muted bg-default shadow-card py-space-lg"
      :actions="[{ label: 'Add data source', icon: 'i-lucide-plus', size: 'sm', onClick: () => edit() }]"
    />
    <ContentPanel v-else>
      <UTable
        :data="sources"
        :columns="columns"
      >
        <template #name-cell="{ row }">
          <TableRecord
            :title="row.original.name"
            :description="t('settings.influxdb') + ' ' + (row.original.queryLanguage === 'flux' ? 'Flux' : 'InfluxQL')"
            clickable
            @select="edit(row.original)"
          />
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
            <UTooltip :text="t('settings.testConnection')">
              <UButton
                size="sm"
                icon="i-lucide-plug"
                :aria-label="t('settings.testConnection')"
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
                :aria-label="t('settings.dataSourceActions')"
                color="neutral"
                variant="ghost"
                :disabled="busy"
              />
            </UDropdownMenu>
          </div>
        </template>
        <template #empty>
          {{ t('settings.noDataSourcesMatchYourSearch') }}
        </template>
      </UTable>
    </ContentPanel>
    <ListPagination
      v-model:page="page"
      v-model:limit="limit"
      :total="total"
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
  </section>
</template>
