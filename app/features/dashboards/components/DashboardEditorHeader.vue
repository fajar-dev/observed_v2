<script setup lang="ts">
const { t } = useLocalization()

const { canWrite } = useAuthentication()
const { kiosk, enterKiosk, exitKiosk } = useDashboardKiosk()
const {
  draft,
  isNew,
  hasDataSources,
  editing,
  dirty,
  busy,
  refreshPanels,
  range,
  from,
  to,
  refreshOptions,
  runtimeRefresh,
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
    get label() {
      return t('dashboards.addPanel')
    },
    icon: 'i-lucide-panel-top',
    disabled: !hasDataSources.value || draft.value.panels.length >= 100,
    onSelect: () => editPanel()
  },
  {
    get label() {
      return t('dashboards.addRow')
    },
    icon: 'i-lucide-rows-3',
    disabled: (draft.value.sections?.length ?? 0) >= 100,
    onSelect: () => editSection()
  }
])
const editItems = computed(() => [
  [snapshot.menu.value],
  [
    {
      get label() {
        return t('dashboards.compactLayout')
      },
      icon: 'i-lucide-panels-top-left',
      onSelect: compactLayout
    }
  ],
  [
    {
      get label() {
        return t('dashboards.dashboardSettings')
      },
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
    icon="i-lucide-layout-dashboard"
    inline
  >
    <template #status>
      <UBadge
        v-if="editing && !kiosk"
        :label="dirty ? t('dashboards.unsaved') : t('dashboards.editing')"
        :title="dirty ? t('dashboards.unsavedChanges') : t('dashboards.editingDashboard')"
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
          :label="t('dashboards.add')"
          icon="i-lucide-plus"
          trailing-icon="i-lucide-chevron-down"
          :aria-label="t('dashboards.addToDashboard')"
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
          :aria-label="t('dashboards.dashboardActions')"
          color="neutral"
          variant="ghost"
        />
      </UDropdownMenu>
      <UButton
        size="sm"
        :label="t('dashboards.discard')"
        icon="i-lucide-x"
        :aria-label="t('dashboards.discardChanges')"
        :ui="{ label: 'hidden sm:inline', leadingIcon: 'sm:hidden' }"
        color="neutral"
        variant="ghost"
        @click="discard"
      />
      <UButton
        size="sm"
        :label="t('dashboards.save')"
        :aria-label="t('dashboards.saveDashboard')"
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
        :label="kiosk ? t('dashboards.exitKiosk') : t('dashboards.kioskMode')"
        :aria-label="kiosk ? t('dashboards.exitKiosk') : t('dashboards.kioskMode')"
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
        :label="t('dashboards.editDashboard')"
        class="flex-fill justify-center sm:flex-initial"
        icon="i-lucide-pencil"
        color="neutral"
        variant="soft"
        @click="editing = true"
      />
      <UDropdownMenu
        v-if="!kiosk"
        :content="{ align: 'end' }"
        :items="[...(canWrite ? [{ label: t('dashboards.dashboardSettings'), icon: 'i-lucide-settings', onSelect: openSettings }] : []), { label: t('dashboards.checkPanelData'), icon: 'i-lucide-stethoscope', onSelect: () => healthOpen = true }, { label: t('dashboards.exportJson'), icon: 'i-lucide-download', onSelect: exportDashboard }, snapshot.menu.value]"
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
        :aria-label="t('dashboards.refreshPanels')"
        color="neutral"
        variant="ghost"
        @click="refreshPanels"
      />
      <USelect
        v-model="runtimeRefresh"
        :placeholder="t('dashboards.refreshInterval')"
        size="sm"
        :items="refreshOptions"
        :aria-label="t('dashboards.autoRefresh')"
      />
    </div>
  </ContentToolbar>
</template>
