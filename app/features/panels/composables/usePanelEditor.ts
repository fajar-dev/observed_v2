import { panelValidationMessage } from '~/features/panels/domain/panel-validation'
import { cloneValue } from '#shared/utils/clone'
import { sensorMapMode } from '#shared/domain/sensor-map'
import {
  optionsForVisualization,
  panelFieldNames,
  reindexQueryOptions
} from '~/features/panels/utils/panel-options'
import { defaultPanelOptions, panelSchema, panelUsesQueries } from '#shared/domain/panel'
import { panelDataSourceId } from '#shared/utils/dashboard-variables'
import type { Panel } from '#shared/domain/panel'
import type { QueryRequest } from '#shared/domain/query'
import type { Ref } from 'vue'

export interface PanelEditorInput {
  panel: Panel
  creating?: boolean
  range: QueryRequest['range']
  from?: string
  to?: string
  variables?: import('#shared/domain/variable').VariableValues
  columns?: 12 | 24
  sourceVariables?: {
    name: string
    label: string
  }[]
}

export function usePanelEditor(
  props: PanelEditorInput,
  open: Ref<boolean>,
  onApply: (panel: Panel) => void
) {
  const { t } = useLocalization()

  const draft = ref<Panel>(cloneValue(props.panel))
  const { data: sources } = useDataSources()
  draft.value.options = {
    ...defaultPanelOptions(),
    ...draft.value.options
  }
  const options = computed(() => draft.value.options!)
  options.value.colorMode ??= ['stat', 'gauge', 'bargauge', 'table', 'sensor-map'].includes(
    draft.value.type
  )
    ? 'thresholds'
    : 'palette'
  options.value.thresholdMode ??= 'absolute'

  if (!options.value.thresholds.some(rule => rule.operator)) {
    options.value.thresholds = [...options.value.thresholds]
      .sort((a, b) => a.value - b.value)
      .map(rule => ({
        ...rule,
        operator: 'gte'
      }))
  }

  function normalizeThresholdDisplay() {
    if (
      ['line', 'area', 'bar'].includes(draft.value.type)
      && options.value.colorMode === 'thresholds'
    ) {
      options.value.thresholdDisplay ??= draft.value.type === 'bar' ? 'segments' : 'lines'
      options.value.colorMode = 'palette'
    }
  }

  normalizeThresholdDisplay()
  watch(
    () => draft.value.type,
    (type) => {
      normalizeThresholdDisplay()

      if (!['line', 'area', 'bar'].includes(type) && options.value.colorMode === 'palette') {
        options.value.colorMode = 'thresholds'
      }
    }
  )
  const queries = computed({
    get: () => [draft.value.query, ...draft.value.additionalQueries],
    set: (values: string[]) => {
      draft.value.query = values[0] ?? ''
      draft.value.additionalQueries = values.slice(1)
    }
  })
  const activeQueryIndices = computed(() =>
    queries.value.flatMap((query, index) => (query.trim() ? [index] : []))
  )
  const previewOptions = computed(() => ({
    ...optionsForVisualization(draft.value.type, options.value),
    queryAliases: reindexQueryOptions(options.value.queryAliases, activeQueryIndices.value),
    queryColors: reindexQueryOptions(options.value.queryColors, activeQueryIndices.value),
    queryThresholds: reindexQueryOptions(options.value.queryThresholds, activeQueryIndices.value)
  }))
  const effectiveSourceId = computed(() => panelDataSourceId(draft.value, props.variables))
  const source = computed(() => sources.value.find(item => item.id === effectiveSourceId.value))
  const sourceItems = computed(() => [
    {
      label: t('common.selectADataSource'),
      value: '@none'
    },
    ...(props.sourceVariables ?? []).map(item => ({
      label: t('panels.variable') + (item.label || item.name),
      value: 'variable:' + item.name
    }))
  ])
  const sourceSelection = computed({
    get: () =>
      draft.value.dataSourceVariable
        ? 'variable:' + draft.value.dataSourceVariable
        : draft.value.dataSourceId || '@none',
    set: (value: string) => {
      if (value.startsWith('variable:')) {
        draft.value.dataSourceVariable = value.slice('variable:'.length)

        return
      }

      draft.value.dataSourceVariable = undefined
      draft.value.dataSourceId = value === '@none' ? null : value
      draft.value.queryLanguage = sources.value.find(item => item.id === value)?.queryLanguage
    }
  })
  const {
    results, failures, loading, run: runQueries, cancel
  } = useQueryRunner()
  const error = ref('')
  const tab = ref('queries')
  const inspector = ref(false)
  const textFields = computed(() =>
    panelFieldNames(
      results.value.flatMap(result => result.columns),
      results.value.flatMap(result => result.rows),
      options.value,
      draft.value.type
    )
  )
  let previewTimer: ReturnType<typeof setTimeout> | undefined

  async function run() {
    error.value = ''
    const inputs =
      !panelUsesQueries(draft.value.type) || !effectiveSourceId.value
        ? []
        : queries.value
            .filter(query => query.trim())
            .map(query => ({
              dataSourceId: effectiveSourceId.value!,
              query,
              range: props.range,
              from: props.from,
              to: props.to,
              variables: props.variables
            }))
    await runQueries(inputs)
    error.value = failures.value.join(' · ')
  }

  watch(
    () =>
      JSON.stringify([
        effectiveSourceId.value,
        panelUsesQueries(draft.value.type),
        ...queries.value
      ]),
    () => {
      clearTimeout(previewTimer)
      cancel()

      if (!panelUsesQueries(draft.value.type)) {
        void run()

        return
      }

      previewTimer = setTimeout(run, 800)
    }
  )
  watch(open, (value) => {
    if (!value) {
      clearTimeout(previewTimer)
      cancel()
    }
  })
  onMounted(run)
  onBeforeUnmount(() => {
    clearTimeout(previewTimer)
  })

  function removeQuerySettings(index: number) {
    const retained = Array.from(
      { length: queries.value.length + 1 },
      (_value, position) => position
    ).filter(position => position !== index)
    options.value.queryAliases = reindexQueryOptions(options.value.queryAliases, retained)
    options.value.queryColors = reindexQueryOptions(options.value.queryColors, retained)
    options.value.queryThresholds = reindexQueryOptions(options.value.queryThresholds, retained)
  }

  function apply() {
    if (!draft.value.title.trim()) {
      error.value = t('panels.enterAPanelTitle')

      return
    }

    const staticPanel = !panelUsesQueries(draft.value.type)

    if (
      (draft.value.type === 'image'
        || (draft.value.type === 'sensor-map' && sensorMapMode(options.value) === 'image'))
      && !options.value.imageSource?.trim()
    ) {
      error.value = t('panels.enterAnImageUrlOrUploadAnImage')

      return
    }

    const appearance = optionsForVisualization(draft.value.type, options.value)
    const retained = staticPanel ? [] : activeQueryIndices.value
    const statements = retained.map(index => queries.value[index]!)
    const validated = panelSchema.safeParse({
      ...draft.value,
      span: Math.min(draft.value.span, props.columns ?? 12),
      ...(staticPanel
        ? {
            dataSourceId: null,
            dataSourceVariable: undefined,
            queryLanguage: undefined
          }
        : {}),
      query: statements[0] ?? '',
      additionalQueries: statements.slice(1),
      options: {
        ...appearance,
        queryAliases: reindexQueryOptions(options.value.queryAliases, retained),
        queryColors: reindexQueryOptions(appearance.queryColors, retained),
        queryThresholds: reindexQueryOptions(appearance.queryThresholds, retained)
      }
    })

    if (!validated.success) {
      error.value = panelValidationMessage(validated.error.issues)

      return
    }

    if (!validated.data.options!.thresholds.some(rule => rule.operator)) {
      validated.data.options!.thresholds.sort((first, second) => first.value - second.value)
    }

    onApply(cloneValue(validated.data))
  }

  useErrorToast(
    () => (open.value ? error.value : ''),
    () => t('panels.panelNeedsAttention')
  )

  return {
    sources,
    draft,
    options,
    previewOptions,
    queries,
    effectiveSourceId,
    source,
    sourceItems,
    sourceSelection,
    results,
    loading,
    error,
    tab,
    inspector,
    textFields,
    run,
    apply,
    removeQuerySettings
  }
}
