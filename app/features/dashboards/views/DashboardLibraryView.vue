<script setup lang="ts">
import { formatDate } from '~/shared/utils/date-time'

import type { TableColumn } from '@nuxt/ui'
import type { Dashboard } from '#shared/domain/dashboard'

const { canCreateDashboard: canWrite } = useAccessPermissions()
const { isAdmin } = useAuthentication()
const {
  dashboards,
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
  folderNames,
  filtered,
  startImport,
  rowMenu,
  createFolder,
  remove
} = provideDashboardLibrary()
const { page, limit, total, items: pageItems } = useListPagination(filtered, [filter, folder, sort])
const { open } = importer
const columns: TableColumn<Dashboard>[] = [
  {
    accessorKey: 'name',
    header: 'Name'
  },
  {
    accessorKey: 'folder',
    header: 'Folder'
  },
  {
    accessorKey: 'updatedAt',
    header: 'Updated'
  },
  {
    id: 'actions',
    header: 'Actions',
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
    icon="i-lucide-panels-top-left"
    title="Dashboards"
    description="Build and organize custom dashboards."
  >
    <template #actions>
      <UButton
        v-if="isAdmin"
        size="sm"
        label="New folder"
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
        <UInput
          v-model="filter"
          size="sm"
          icon="i-lucide-search"
          placeholder="Search dashboards"
          aria-label="Search dashboards"
          class="w-full sm:max-w-search sm:flex-fill"
        />
        <USelect
          v-model="folder"
          placeholder="Filter by folder"
          size="sm"
          :items="[{ label: 'All folders', value: '@all' }, { label: 'General', value: 'folder:General' }, ...folderNames.filter(name => name !== 'General').map(name => ({ label: name, value: 'folder:' + name }))]"
          aria-label="Filter folder"
        />
      </div>
      <div class="flex w-full min-w-none items-center justify-between gap-space-sm sm:w-auto">
        <USelect
          v-model="sort"
          placeholder="Sort dashboards"
          size="sm"
          :items="[{ label: 'Recently updated', value: 'updated' }, { label: 'Name A–Z', value: 'name' }]"
          aria-label="Sort dashboards"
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
      v-else-if="!filtered.length"
      variant="naked"
      icon="i-lucide-panels-top-left"
      size="sm"
      class="rounded-lg border border-muted bg-default shadow-card py-space-lg"
      :title="dashboards.length ? 'No matching dashboards' : 'Create your first dashboard'"
      :description="dashboards.length ? 'Try a different search or filter.' : 'Visualize your data or import dashboard JSON.'"
      :actions="dashboards.length || !canWrite ? [] : [{ label: 'Create dashboard', disabled: !hasDataSources, to: '/dashboards/new', icon: 'i-lucide-plus', size: 'sm' }]"
    />
    <ContentPanel v-else-if="view === 'list'">
      <UTable
        :data="pageItems"
        :columns="columns"
      >
        <template #name-cell="{ row }">
          <NuxtLink
            :to="'/dashboards/' + row.original.id"
            class="flex min-w-none items-center gap-space-md font-medium text-highlighted hover:text-primary"
          ><UIcon
            name="i-lucide-panels-top-left"
            class="size-icon-md shrink-none text-primary"
          /><span class="truncate">{{ row.original.name }}</span></NuxtLink>
          <p
            v-if="row.original.description"
            class="mt-space-xs max-w-summary truncate text-xs text-muted"
          >
            {{ row.original.description }}
          </p>
        </template>
        <template #folder-cell="{ row }">
          {{ row.original.folder || 'General' }}
        </template>
        <template #updatedAt-cell="{ row }">
          <span class="whitespace-nowrap">{{ formatDate(row.original.updatedAt) }}</span>
        </template>
        <template #actions-cell="{ row }">
          <UDropdownMenu
            :items="rowMenu(row.original)"
            :content="{ align: 'end' }"
          >
            <UButton
              size="sm"
              icon="i-lucide-ellipsis-vertical"
              aria-label="Dashboard actions"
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
        v-for="item in pageItems"
        :key="item.id"
      >
        <div class="flex items-center gap-space-md">
          <UIcon
            name="i-lucide-panels-top-left"
            class="size-icon-md shrink-none text-primary"
          />
          <NuxtLink
            :to="'/dashboards/' + item.id"
            class="min-w-none flex-fill truncate text-sm font-medium text-highlighted hover:text-primary"
            :title="item.name"
          >{{ item.name }}</NuxtLink>
          <UDropdownMenu
            :items="rowMenu(item)"
            :content="{ align: 'end' }"
          >
            <UButton
              size="sm"
              icon="i-lucide-ellipsis-vertical"
              aria-label="Dashboard actions"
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
        <div class="mt-space-sm flex flex-wrap items-center gap-space-sm text-xs text-dimmed">
          <span>{{ item.folder || 'General' }}</span><span>·</span><span>{{ item.panels.length }} panels</span>
        </div>
      </UCard>
    </div>
    <ListPagination
      v-model:page="page"
      v-model:limit="limit"
      :total="total"
    />
    <UModal
      v-model:open="folderOpen"
      title="New folder"
    >
      <template #body>
        <UFormField label="Folder name">
          <UInput
            v-model="folderName"
            placeholder="Application metrics"
            class="w-full"
            @keydown.enter="createFolder"
          />
        </UFormField>
      </template>
      <template #footer>
        <UButton
          size="sm"
          label="Cancel"
          color="neutral"
          variant="ghost"
          @click="folderOpen = false"
        /><UButton
          size="sm"
          label="Create folder"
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
      :label="selected?.name ?? 'dashboard'"
      :loading="busy"
      :error="error"
      @confirm="remove"
    />
  </ApplicationPage>
</template>
