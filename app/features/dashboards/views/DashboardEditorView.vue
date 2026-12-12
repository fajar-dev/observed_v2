<script setup lang="ts">
import { dashboardDesignStyle } from '~/features/design/utils/design-style'

const { t } = useLocalization()

const { canWrite } = useAuthentication()
const { kiosk, exitKiosk } = useDashboardKiosk()

function handleEscape(event: KeyboardEvent) {
  if (event.key === 'Escape' && kiosk.value) {
    // Let the topmost popup consume Escape before leaving kiosk.
    if (
      event.defaultPrevented
      || document.querySelector(
        '[role="dialog"][data-state="open"], [role="menu"][data-state="open"], [role="listbox"]'
      )
    ) {
      return
    }

    event.preventDefault()
    void exitKiosk()
  }
}

onMounted(() => window.addEventListener('keydown', handleEscape))
onBeforeUnmount(() => window.removeEventListener('keydown', handleEscape))
const {
  draft,
  ready,
  isNew,
  hasDataSources,
  sourcesError,
  error,
  removeOpen,
  settings,
  variableErrors,
  variablesLoading,
  refreshVariables,
  resolvedVariables,
  editing,
  range,
  from,
  to,
  refreshKey,
  panel,
  panelOpen,
  panelSession,
  panelToRemove,
  removePanelOpen,
  requestRemovePanel,
  confirmRemovePanel,
  finishPanelClose,
  collapsedRows,
  editSection,
  removeSection,
  moveSection,
  collapseSection,
  movePanel,
  healthOpen,
  busy,
  editPanel,
  updateLayout,
  duplicate,
  remove,
  applyPanel,
  setDashboard,
  refreshList
} = provideDashboardEditor()
provideDashboardDesign(computed(() => draft.value.appearance))
useErrorToast(() => sourcesError.value || (!removeOpen.value && !settings.value ? error.value : ''))

useNotice(() =>
  Object.keys(variableErrors.value).length
    ? {
        get title() {
          return t('dashboards.reviewDashboardFilters')
        },
        description: Object.values(variableErrors.value).join(' '),
        color: 'warning',
        actions: [
          {
            get label() {
              return t('dashboards.reloadValues')
            },
            onClick: refreshVariables
          }
        ]
      }
    : undefined
)
</script>

<template>
  <ApplicationPage
    data-dashboard-snapshot
    :style="dashboardDesignStyle(draft.appearance)"
    :data-snapshot-loading="!ready || variablesLoading"
    :title="draft.name"
  >
    <template #header>
      <DashboardEditorHeader />
    </template>
    <USkeleton
      v-if="!ready || variablesLoading"
      class="h-placeholder w-full rounded-lg"
    />
    <template v-else>
      <DashboardVariables />
      <DashboardGrid
        v-if="(draft.panels.length || draft.sections?.length) && !Object.keys(variableErrors).length"
        :key="draft.columns ?? 12"
        :columns="draft.columns ?? 12"
        :sections="draft.sections"
        :collapsed-rows="collapsedRows"
        :panels="draft.panels"
        :editing="editing && !kiosk"
        :kiosk="kiosk"
        :range="range"
        :from="from"
        :to="to"
        :variables="resolvedVariables"
        :refresh="refreshKey"
        @layout="updateLayout"
        @edit="editPanel"
        @remove="requestRemovePanel"
        @duplicate="duplicate"
        @edit-section="editSection"
        @remove-section="removeSection"
        @move-section="moveSection"
        @collapse-section="collapseSection"
        @move="movePanel"
        @add-panel="sectionId => editPanel(undefined, sectionId)"
      />
      <UEmpty
        v-else-if="!draft.panels.length"
        variant="naked"
        size="sm"
        class="rounded-lg border border-muted bg-default py-space-lg shadow-card"
        icon="i-lucide-panels-top-left"
        :title="kiosk ? t('dashboards.noPanels') : t('dashboards.addYourFirstPanel')"
        :description="t('dashboards.chooseADataSourceBuildAQueryAndSelectAVisualization')"
        :actions="kiosk || !canWrite ? [] : [{ label: t('dashboards.addPanel'), disabled: !hasDataSources, icon: 'i-lucide-plus', size: 'sm', onClick: () => editPanel() }]"
      />
      <UEmpty
        v-else
        variant="naked"
        size="sm"
        class="rounded-lg border border-muted bg-default py-space-lg shadow-card"
        icon="i-lucide-list-filter"
        :title="t('dashboards.chooseFilterValues')"
        :description="t('dashboards.resolveTheFiltersAboveToLoadYourPanels')"
      />
    </template>
    <PanelEditor
      v-if="panel"
      :key="panelSession"
      v-model:open="panelOpen"
      :panel="panel"
      :creating="!draft.panels.some(item => item.id === panel?.id)"
      :columns="draft.columns"
      :source-variables="draft.variables?.filter(variable => variable.type === 'datasource')"
      :range="range"
      :from="from"
      :to="to"
      :variables="resolvedVariables"
      @apply="applyPanel"
      @closed="finishPanelClose"
    />
    <ConfirmDeleteDialog
      v-model:open="removePanelOpen"
      resource="panel"
      :label="panelToRemove?.title || t('dashboards.panelLabel')"
      @confirm="confirmRemovePanel"
    />
    <DashboardDiagnostics
      v-if="!isNew && ready"
      v-model:open="healthOpen"
      :dashboard="{ ...draft, id: String($route.params.id) }"
      @repaired="setDashboard($event); refreshList(); refreshVariables()"
    />
    <template #footer>
      <ApplicationFooter data-snapshot-ignore />
    </template>
    <DashboardSettingsDrawer />
    <DashboardSectionEditor />
    <ConfirmDeleteDialog
      v-model:open="removeOpen"
      resource="dashboard"
      mode="trash"
      :label="draft.name"
      :loading="busy"
      :error="error"
      @confirm="remove"
    />
  </ApplicationPage>
</template>
