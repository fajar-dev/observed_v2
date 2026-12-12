<script setup lang="ts">
import { NuxtLink } from '#components'
import { formatDate } from '~/shared/utils/date-time'

import type { TableColumn } from '@nuxt/ui'
import type { DashboardSummary } from '#shared/domain/catalog'

const { t } = useLocalization()

const { canWrite } = useAuthentication()
const { isAdmin } = useAuthentication()
const {
  lifecycle,
  dashboards,
  folders,
  loadError,
  sourcesError,
  hasDataSources,
  status,
  busy,
  error,
  importer,
  filter,
  folder,
  view,
  sort,
  folderOpen,
  folderName,
  removeOpen,
  selected,
  page,
  limit,
  total,
  startImport,
  rowMenu,
  createFolder,
  remove
} = provideDashboardLibrary()
const { open } = importer
const folderFilterItems = computed(() => [
  {
    label: t('dashboards.allFolders'),
    value: '@all'
  },
  {
    label: t('dashboards.general'),
    value: '@general'
  },
  ...folders.value.map(item => ({
    label: item.name,
    value: item.id
  }))
])
const columns: TableColumn<DashboardSummary>[] = [
  {
    accessorKey: 'name',
    get header() {
      return t('dashboards.name')
    }
  },
  {
    accessorKey: 'folder',
    get header() {
      return t('dashboards.folder')
    }
  },
  {
    accessorKey: 'updatedAt',
    get header() {
      return lifecycle.value === 'deleted' ? t('common.deletedAt') : t('dashboards.updated')
    }
  },
  {
    id: 'actions',
    get header() {
      return t('dashboards.actions')
    },
    meta: {
      class: {
        th: 'w-control-md text-right',
        td: 'w-control-md text-right'
      }
    }
  }
]
useErrorToast(
  () =>
    loadError.value || sourcesError.value || (!open.value && !removeOpen.value ? error.value : '')
)
</script>

<template>
  <ApplicationPage
    icon="i-lucide-layout-dashboard"
    :title="t('dashboards.dashboards')"
    :description="t('dashboards.buildAndOrganizeCustomDashboards')"
  >
    <template #actions>
      <UButton
        v-if="isAdmin"
        size="sm"
        :label="t('dashboards.newFolder')"
        icon="i-lucide-folder-plus"
        color="neutral"
        variant="soft"
        @click="folderOpen = true"
      />
      <NewDashboardMenu
        :import-action="startImport"
        :disabled="!hasDataSources"
      />
    </template>
    <div class="flex min-w-none flex-wrap items-center justify-between gap-space-sm">
      <div
        class="flex w-full min-w-none flex-col gap-space-sm sm:w-auto sm:flex-fill sm:flex-row sm:items-center"
      >
        <CollectionSearch
          v-model="filter"
          :label="t('dashboards.searchDashboards')"
          class="sm:flex-fill"
        />
        <LifecycleFilter v-model="lifecycle" />
        <USelect
          v-model="folder"
          :placeholder="t('dashboards.filterByFolder')"
          size="sm"
          :items="folderFilterItems"
          :aria-label="t('dashboards.filterFolder')"
        />
      </div>
      <div class="flex w-full min-w-none items-center justify-between gap-space-sm sm:w-auto">
        <USelect
          v-model="sort"
          :placeholder="t('dashboards.sortDashboards')"
          size="sm"
          :items="[{ label: t('dashboards.recentlyUpdated'), value: 'updated' }, { label: t('dashboards.nameAZ'), value: 'name' }]"
          :aria-label="t('dashboards.sortDashboards')"
          class="flex-fill sm:flex-initial"
        />
        <ViewToggle v-model="view" />
      </div>
    </div>
    <USkeleton
      v-if="status === 'pending' && !dashboards.length"
      class="h-placeholder rounded-lg"
    />
    <UEmpty
      v-else-if="!dashboards.length"
      variant="naked"
      icon="i-lucide-layout-dashboard"
      size="sm"
      class="rounded-lg border border-muted bg-default shadow-card py-space-lg"
      :title="lifecycle === 'deleted' ? t('common.noDeletedItems') : filter || folder !== '@all' ? t('dashboards.noMatchingDashboards') : t('dashboards.createYourFirstDashboard')"
      :description="lifecycle === 'deleted' ? t('common.deletedItemsHint') : filter || folder !== '@all' ? t('dashboards.tryADifferentSearchOrFilter') : t('dashboards.visualizeYourDataOrImportDashboardJson')"
      :actions="lifecycle === 'deleted' || filter || folder !== '@all' || !canWrite ? [] : [{ label: 'Create dashboard', disabled: !hasDataSources, to: '/dashboards/new', icon: 'i-lucide-plus', size: 'sm' }]"
    />
    <ContentPanel v-else-if="view === 'list'">
      <UTable
        :data="dashboards"
        :columns="columns"
      >
        <template #name-cell="{ row }">
          <TableRecord
            :title="row.original.name"
            :description="row.original.description"
            :to="lifecycle === 'deleted' ? undefined : '/dashboards/' + row.original.id"
          />
        </template>
        <template #folder-cell="{ row }">
          {{ row.original.folder || t('dashboards.general') }}
        </template>
        <template #updatedAt-cell="{ row }">
          <span
            class="whitespace-nowrap text-xs text-muted"
          >{{ formatDate(row.original.deletedAt ?? row.original.updatedAt) }}</span>
        </template>
        <template #actions-cell="{ row }">
          <UDropdownMenu
            v-if="lifecycle === 'active' || canWrite"
            :items="rowMenu(row.original)"
            :content="{ align: 'end' }"
          >
            <UButton
              size="sm"
              icon="i-lucide-ellipsis-vertical"
              :aria-label="t('dashboards.dashboardActions')"
              color="neutral"
              variant="ghost"
            />
          </UDropdownMenu>
        </template>
      </UTable>
    </ContentPanel>
    <div
      v-else
      class="grid gap-space-md sm:grid-cols-pair xl:grid-cols-trio"
    >
      <UCard
        v-for="item in dashboards"
        :key="item.id"
      >
        <div class="flex items-center gap-space-md">
          <component
            :is="lifecycle === 'deleted' ? 'span' : NuxtLink"
            :to="lifecycle === 'deleted' ? undefined : '/dashboards/' + item.id"
            class="min-w-none flex-fill truncate text-sm font-medium text-highlighted hover:text-primary"
            :title="item.name"
          >
            {{ item.name }}
          </component>
          <UDropdownMenu
            v-if="lifecycle === 'active' || canWrite"
            :items="rowMenu(item)"
            :content="{ align: 'end' }"
          >
            <UButton
              size="sm"
              icon="i-lucide-ellipsis-vertical"
              :aria-label="t('dashboards.dashboardActions')"
              color="neutral"
              variant="ghost"
            />
          </UDropdownMenu>
        </div>
        <p
          v-if="item.description"
          class="mt-space-xs line-clamp-summary text-xs text-muted"
        >
          {{ item.description }}
        </p>
        <p class="mt-space-sm text-xs text-dimmed">
          {{ item.folder || t('dashboards.general') }}
        </p>
      </UCard>
    </div>
    <ListPagination
      v-model:page="page"
      v-model:limit="limit"
      :total="total"
    />
    <UModal
      v-model:open="folderOpen"
      :title="t('dashboards.newFolder')"
    >
      <template #body>
        <UFormField :label="t('dashboards.folderName')">
          <UInput
            v-model="folderName"
            :placeholder="t('dashboards.structureMonitoringExample')"
            class="w-full"
            @keydown.enter="createFolder"
          />
        </UFormField>
      </template>
      <template #footer>
        <UButton
          size="sm"
          :label="t('dashboards.cancel')"
          color="neutral"
          variant="ghost"
          @click="folderOpen = false"
        /><UButton
          size="sm"
          :label="t('dashboards.createFolder')"
          :loading="busy"
          :disabled="!folderName.trim()"
          @click="createFolder"
        />
      </template>
    </UModal>
    <DashboardImportDialog />
    <ConfirmDeleteDialog
      v-model:open="removeOpen"
      resource="dashboard"
      :mode="lifecycle === 'deleted' ? 'permanent' : 'trash'"
      :label="selected?.name ?? 'dashboard'"
      :loading="busy"
      :error="error"
      @confirm="remove"
    />
  </ApplicationPage>
</template>
