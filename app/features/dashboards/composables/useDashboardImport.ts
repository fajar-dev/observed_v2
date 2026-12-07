import { panelUsesQueries } from '#shared/domain/panel'
import type { Ref } from 'vue'
import type { DataSourceOption } from '#shared/domain/data-source'
import type { DashboardDefinition, DashboardDiagnostic } from '#shared/domain/dashboard'
import { cloneValue } from '#shared/utils/clone'
import { dashboardSourceIssues } from '#shared/utils/dashboard-source-mapping'

export function useDashboardImport(
  sources: Ref<DataSourceOption[]>,
  refresh: () => Promise<unknown>
) {
  const { t } = useLocalization()

  const router = useRouter()
  const apiRequest = useApiRequest()
  const { busy, perform, error } = useAsyncAction()
  const open = ref(false)
  const json = ref('')
  const dataSourceId = ref('@none')
  const checking = ref(false)
  const readingFile = ref(false)
  let fileGeneration = 0
  const preview = ref<{
    dashboard: DashboardDefinition
    warnings: string[]
  }>()
  const fingerprint = computed(() => JSON.stringify(preview.value?.dashboard))
  const checkState = shallowRef<{
    fingerprint: string | undefined
    result: DashboardDiagnostic
  }>()
  const diagnostics = computed(() =>
    checkState.value?.fingerprint === fingerprint.value ? checkState.value?.result : undefined
  )
  const mappingIssues = computed(() =>
    preview.value ? dashboardSourceIssues(preview.value.dashboard, sources.value, true) : []
  )
  const sourceOptions = computed(() => [
    {
      label: t('common.selectADataSource'),
      value: '@none'
    },
    ...sources.value.map(item => ({
      label: item.name,
      value: item.id
    }))
  ])
  let generation = 0

  function startImport() {
    if (!sources.value.length) {
      return
    }

    generation++
    preview.value = undefined
    checkState.value = undefined

    if (!sources.value.some(source => source.id === dataSourceId.value)) {
      dataSourceId.value = sources.value.length === 1 ? sources.value[0]!.id : '@none'
    }

    error.value = ''
    open.value = true
  }

  async function readFile(file: File | null | undefined) {
    const current = ++fileGeneration
    json.value = ''
    error.value = ''
    readingFile.value = false
    await nextTick()

    if (current !== fileGeneration || !open.value) {
      return
    }

    if (!file) {
      return
    }

    if (file.size > 2 * 1024 * 1024) {
      error.value = t('dashboards.jsonFileTooLarge')

      return
    }

    readingFile.value = true

    try {
      const text = await file.text()

      if (current === fileGeneration && open.value) {
        json.value = text
      }
    } catch {
      if (current === fileGeneration && open.value) {
        error.value = t('dashboards.theFileCouldNotBeReadSelectItAgainOrPasteItsJson')
      }
    } finally {
      if (current === fileGeneration) {
        readingFile.value = false
      }
    }
  }

  async function inspect() {
    preview.value = undefined
    checkState.value = undefined
    const current = generation
    await perform(async () => {
      let document: unknown

      try {
        document = JSON.parse(json.value.replace(/^\uFEFF/, ''))
      } catch {
        throw new Error(
          t('dashboards.theDashboardJsonIsInvalidCheckItsCommasBracketsAndQuotedStringsThen')
        )
      }

      if (
        dataSourceId.value !== '@none'
        && !sources.value.some(source => source.id === dataSourceId.value)
      ) {
        throw new Error(t('dashboards.theSelectedDefaultSourceIsUnavailableChooseAnotherSource'))
      }

      try {
        const result = await apiRequest<{
          dashboard: DashboardDefinition
          warnings: string[]
        }>('dashboard-imports/preview', {
          method: 'POST',
          body: {
            dataSourceId: dataSourceId.value === '@none' ? null : dataSourceId.value,
            document
          }
        })

        if (current === generation && open.value) {
          preview.value = result
        }
      } catch (failure) {
        if (current === generation && open.value) {
          throw failure
        }
      }
    })
  }

  async function validate(dashboard: DashboardDefinition) {
    const issues = dashboardSourceIssues(dashboard, sources.value, true)
    const missing = dashboard.panels.filter(
      panel => panelUsesQueries(panel.type) && !panel.query.trim()
    )

    if (issues.length) {
      throw new Error(issues.slice(0, 6).join('\n'))
    }

    if (missing.length) {
      throw new Error(
        t('dashboards.addAQueryFor', {
          value1: missing
            .slice(0, 5)
            .map(panel => '"' + panel.title + '"')
            .join(', ')
        })
      )
    }

    return apiRequest<DashboardDiagnostic>('dashboard-imports/check', {
      method: 'POST',
      body: dashboard
    })
  }

  async function checkImport() {
    if (!preview.value || checking.value || busy.value) {
      return
    }

    const current = generation
    const signature = fingerprint.value
    const snapshot = cloneValue(preview.value.dashboard)
    checking.value = true
    error.value = ''

    try {
      const result = await validate(snapshot)

      if (open.value && generation === current && signature === fingerprint.value) {
        checkState.value = {
          fingerprint: signature,
          result
        }
      }
    } catch (failure) {
      if (open.value && current === generation && signature === fingerprint.value) {
        error.value = apiErrorMessage(failure)
      }
    } finally {
      checking.value = false
    }
  }

  async function importDashboard() {
    if (!preview.value || checking.value || !sources.value.length) {
      return
    }

    const current = generation
    const signature = fingerprint.value
    const dashboard = cloneValue(preview.value.dashboard)
    await perform(async () => {
      const validation = await validate(dashboard)

      if (!open.value || generation !== current) {
        return
      }

      if (signature !== fingerprint.value) {
        throw new Error(
          t('dashboards.theDashboardChangedDuringValidationReviewTheChangesAndImportAgain')
        )
      }

      checkState.value = {
        fingerprint: signature,
        result: validation
      }
      const variableErrors = Object.entries(validation.variables.errors).map(([name, message]) =>
        t('dashboards.variableError', {
          value1: name,
          value2: message
        })
      )

      if (variableErrors.length) {
        throw new Error(variableErrors.join('\n'))
      }

      const failures = validation.panels.filter(
        panel => panel.status === 'error' || panel.status === 'unconfigured'
      )

      if (failures.length) {
        throw new Error(
          failures
            .slice(0, 5)
            .map(panel =>
              t('dashboards.panel', {
                value1: panel.title,
                value2: panel.message || 'Review the query and source.'
              })
            )
            .join('\n')
        )
      }

      dashboard.variables = validation.variables.variables
      const saved = await apiRequest<{ id: string }>('dashboards', {
        method: 'POST',
        body: dashboard
      })
      open.value = false
      await refresh()
      await router.push(`/dashboards/${saved.id}?edit=1`)
    })
  }

  watch(
    [json, dataSourceId],
    () => {
      generation++
      preview.value = undefined
      checkState.value = undefined
      error.value = ''
    },
    { flush: 'sync' }
  )
  watch(open, (value) => {
    if (!value) {
      generation++
      fileGeneration++
      readingFile.value = false
    }
  })

  return {
    busy,
    error,
    open,
    json,
    dataSourceId,
    diagnostics,
    mappingIssues,
    checking,
    preview,
    sourceOptions,
    startImport,
    readFile,
    readingFile,
    inspect,
    checkImport,
    importDashboard
  }
}
