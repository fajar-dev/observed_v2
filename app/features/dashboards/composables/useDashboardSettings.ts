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
  const settings = ref(false)
  const settingsTab = ref('general')
  const jsonDocument = ref('')
  const versionLoading = ref(false)
  const versions = ref<
    {
      id: string
      updatedAt: string
      snapshot: DashboardDefinition
    }[]
  >([])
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
  }

  async function loadVersions() {
    if (isNew) {
      return
    }

    versionLoading.value = true

    try {
      versions.value = await apiRequest('dashboards/' + id + '/versions')
    } catch (failure) {
      settingsError.value = apiErrorMessage(failure)
    } finally {
      versionLoading.value = false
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
    settingsError,
    openSettings,
    addVariable,
    updateVariable,
    exportDashboard,
    loadVersions,
    applyJson
  }
}
