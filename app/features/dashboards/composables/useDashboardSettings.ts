import type { DashboardVersionSummary } from '#shared/domain/catalog'
import type { Ref } from 'vue'
import type { DashboardDefinition } from '#shared/domain/dashboard'
import type { DashboardVariable } from '#shared/domain/variable'
import { dashboardSchema } from '#shared/domain/dashboard'

export function useDashboardSettings(
  draft: Ref<DashboardDefinition>,
  editing: Ref<boolean>,
  id: string,
  isNew: boolean
) {
  const { t } = useLocalization()

  const apiRequest = useApiRequest()
  const toast = useNotifications()
  const activity = useActivityEvents()
  const settings = ref(false)
  const settingsTab = ref('general')
  const jsonDocument = ref('')
  const versionCollection = useServerCollection<DashboardVersionSummary>(
    'dashboards/' + id + '/versions',
    {},
    { immediate: false }
  )
  const {
    data: versions,
    page: versionPage,
    limit: versionLimit,
    total: versionTotal
  } = versionCollection
  const versionLoading = computed(() => versionCollection.status.value === 'pending')
  const settingsError = ref('')

  function openSettings() {
    editing.value = true
    settingsTab.value = 'general'
    settingsError.value = ''
    settings.value = true
  }

  function addVariable() {
    draft.value.variables ??= []
    let index = 1

    while (draft.value.variables.some(item => item.name === 'sensor' + index)) {
      index++
    }

    draft.value.variables.push({
      name: 'sensor' + index,
      label: '',
      type: 'custom',
      values: ['Sensor-01'],
      current: 'Sensor-01'
    })
  }

  function updateVariable(variable: DashboardVariable, text: string) {
    variable.values = text
      .split(',')
      .map(value => value.trim())
      .filter(Boolean)
      .slice(0, 100)
    variable.current = variable.values.includes(variable.current)
      ? variable.current
      : (variable.values[0] ?? '')
  }

  function exportDashboard() {
    downloadFile(
      draft.value.name.replace(/[^a-z0-9_-]+/gi, '-') + '.json',
      JSON.stringify(draft.value, null, 2)
    )
    activity.record('exportJson')
  }

  async function loadVersions() {
    if (isNew) {
      return
    }

    await versionCollection.refresh()

    if (versionCollection.error.value) {
      settingsError.value = apiErrorMessage(versionCollection.error.value)
    }
  }

  async function restoreVersion(versionId: string) {
    try {
      const version = await apiRequest<{ snapshot: DashboardDefinition }>(
        'dashboards/' + id + '/versions/' + versionId
      )
      draft.value = {
        ...version.snapshot,
        revision: draft.value.revision
      }
      settings.value = false
      editing.value = true
    } catch (failure) {
      settingsError.value = apiErrorMessage(failure)
    }
  }

  watch(settingsTab, (tab) => {
    if (tab === 'versions') {
      void loadVersions()
    }

    if (tab === 'json') {
      jsonDocument.value = JSON.stringify(draft.value, null, 2)
    }
  })

  function applyJson() {
    settingsError.value = ''

    try {
      const parsed = dashboardSchema.parse(JSON.parse(jsonDocument.value))
      draft.value = {
        ...parsed,
        revision: draft.value.revision
      }
      toast.add({
        get title() {
          return t('dashboards.dashboardJsonApplied')
        },
        get description() {
          return t('dashboards.reviewTheChangesAndSaveTheDashboardToKeepThem')
        }
      })
      settings.value = false
    } catch (failure) {
      settingsError.value =
        failure instanceof Error ? failure.message : t('dashboards.invalidDashboardJson')
    }
  }

  return {
    settings,
    settingsTab,
    jsonDocument,
    versionLoading,
    versions,
    versionPage,
    versionLimit,
    versionTotal,
    restoreVersion,
    settingsError,
    openSettings,
    addVariable,
    updateVariable,
    exportDashboard,
    loadVersions,
    applyJson
  }
}
