<script setup lang="ts">
const canWrite = useDashboardWriteAccess()
const { kiosk, enterKiosk, exitKiosk } = useDashboardKiosk()
const {
  draft,
  isNew,
  hasDataSources,
  editing,
  dirty,
  busy,
  refreshKey,
  range,
  from,
  to,
  refreshOptions,
  editPanel,
  editSection,
  compactLayout,
  openSettings,
  save,
  discard,
  healthOpen,
  exportDashboard
} = useDashboardEditor()
const snapshot = useDashboardSnapshot(
  () => document.querySelector<HTMLElement>('[data-dashboard-snapshot]'),
  () => draft.value.name
)
const addItems = computed(() => [
  {
    label: 'Add panel',
    icon: 'i-lucide-panel-top',
    disabled: !hasDataSources.value || draft.value.panels.length >= 100,
    onSelect: () => editPanel()
  },
  {
    label: 'Add row',
    icon: 'i-lucide-rows-3',
    disabled: (draft.value.sections?.length ?? 0) >= 100,
    onSelect: () => editSection()
  }
])
const editItems = computed(() => [
  [snapshot.menu.value],
  [
    {
      label: 'Compact layout',
      icon: 'i-lucide-panels-top-left',
      onSelect: compactLayout
    }
  ],
  [
    {
      label: 'Dashboard settings',
      icon: 'i-lucide-settings',
      onSelect: openSettings
    }
  ]
])
</script>

<template>
  <ContentToolbar
    :title="draft.name"
    :description="draft.description || undefined"
    icon="i-lucide-panels-top-left"
    inline
  >
    <template #status>
      <UBadge
        v-if="editing && !kiosk"
        :label="dirty ? 'Unsaved' : 'Editing'"
        :title="dirty ? 'Unsaved changes' : 'Editing dashboard'"
        color="warning"
        variant="soft"
        class="shrink-none"
      />
    </template>
    <div
      v-if="editing && !kiosk"
      data-snapshot-ignore
      class="flex w-full shrink-none sm:w-auto [&>button:first-child]:flex-fill sm:[&>button:first-child]:flex-initial items-center gap-space-sm"
    >
      <UDropdownMenu
        :items="addItems"
        :content="{ align: 'end' }"
      >
        <UButton
          size="sm"
          label="Add"
          icon="i-lucide-plus"
          trailing-icon="i-lucide-chevron-down"
          aria-label="Add to dashboard"
          color="neutral"
          variant="soft"
        />
      </UDropdownMenu>
      <UDropdownMenu
        :items="editItems"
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
      <UButton
        size="sm"
        label="Discard"
        icon="i-lucide-x"
        aria-label="Discard changes"
        :ui="{ label: 'hidden sm:inline', leadingIcon: 'sm:hidden' }"
        color="neutral"
        variant="ghost"
        @click="discard"
      />
      <UButton
        size="sm"
        label="Save"
        aria-label="Save dashboard"
        :disabled="isNew && !hasDataSources"
        icon="i-lucide-save"
        :loading="busy"
        @click="save"
      />
    </div>
    <div
      v-else
      data-snapshot-ignore
      class="flex w-full shrink-none sm:w-auto items-center gap-space-sm"
    >
      <UButton
        size="sm"
        :label="kiosk ? 'Exit kiosk' : 'Kiosk mode'"
        :aria-label="kiosk ? 'Exit kiosk' : 'Kiosk mode'"
        :ui="{ label: kiosk || !canWrite ? '' : 'hidden sm:inline' }"
        :class="kiosk || !canWrite ? 'flex-fill justify-center sm:flex-initial' : undefined"
        :icon="kiosk ? 'i-lucide-minimize' : 'i-lucide-maximize'"
        :aria-keyshortcuts="kiosk ? 'Escape' : undefined"
        color="neutral"
        variant="ghost"
        @click="kiosk ? exitKiosk() : enterKiosk()"
      />
      <UButton
        v-if="canWrite && !kiosk"
        size="sm"
        label="Edit dashboard"
        class="flex-fill justify-center sm:flex-initial"
        icon="i-lucide-pencil"
        color="neutral"
        variant="soft"
        @click="editing = true"
      />
      <UDropdownMenu
        v-if="!kiosk"
        :content="{ align: 'end' }"
        :items="[...(canWrite ? [{ label: 'Dashboard settings', icon: 'i-lucide-settings', onSelect: openSettings }] : []), { label: 'Check panel data', icon: 'i-lucide-stethoscope', onSelect: () => healthOpen = true }, { label: 'Export JSON', icon: 'i-lucide-download', onSelect: exportDashboard }, snapshot.menu.value]"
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
    <div
      class="flex w-full min-w-none max-w-full sm:w-auto [&>button]:min-w-none [&>button]:flex-fill sm:[&>button]:flex-initial items-center gap-space-sm"
    >
      <USeparator
        orientation="vertical"
        class="hidden h-control-sm shrink-none md:block"
      />
      <TimeRangePicker
        v-model="range"
        v-model:from="from"
        v-model:to="to"
      />
      <UButton
        size="sm"
        icon="i-lucide-refresh-cw"
        aria-label="Refresh panels"
        color="neutral"
        variant="ghost"
        @click="refreshKey++"
      />
      <USelect
        v-model="draft.refresh"
        placeholder="Refresh interval"
        size="sm"
        :items="refreshOptions"
        aria-label="Auto refresh"
      />
    </div>
  </ContentToolbar>
</template>
