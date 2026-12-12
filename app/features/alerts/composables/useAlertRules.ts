import { collectionQuerySchema } from '#shared/domain/collection'
import type { AlertRuleSummary } from '#shared/domain/catalog'
import { alertRuleSchema } from '#shared/domain/alert-rule'
import { createAlertRuleDraft } from '../domain/alert-editor'
import { alertPresentation } from '../domain/alert-presentation'
import { cloneValue } from '#shared/utils/clone'
import { ranges } from '#shared/domain/query'
import type { AlertRuleInput, AlertRule } from '#shared/domain/alert-rule'

function createAlertRules() {
  const { t } = useLocalization()
  const apiRequest = useApiRequest()
  const { canWrite } = useAuthentication()
  usePageSeo(
    () => t('alerts.alerts'),
    () => t('alerts.manageAlertRulesInObserved')
  )
  const lifecycle = ref<'active' | 'deleted'>('active')
  const stateFilter = ref('all')
  const {
    data: alerts,
    error: loadError,
    status,
    refresh,
    search,
    page,
    limit,
    total
  } = useServerCollection<AlertRuleSummary>('alert-rules', () => ({
    lifecycle: lifecycle.value,
    state:
      lifecycle.value === 'deleted' || stateFilter.value === 'all' ? undefined : stateFilter.value
  }))
  const { data: sources, error: sourcesError } = useDataSources()
  const { data: alertHooks, error: alertHooksError } = useAlertHookOptions()
  const { busy, error, perform } = useAsyncAction()
  const toast = useNotifications()
  const route = useRoute()
  const router = useRouter()
  watch(
    () => route.query.state,
    (value) => {
      const parsed = collectionQuerySchema.shape.state.safeParse(value)
      stateFilter.value = parsed.success && parsed.data ? parsed.data : 'all'
    },
    { immediate: true }
  )
  const open = ref(false)
  const removeOpen = ref(false)
  const historyOpen = ref(false)
  const editing = ref<AlertRule>()
  const removing = ref<Pick<AlertRuleSummary, 'id' | 'name'>>()
  const evaluating = ref('')
  const form = reactive<AlertRuleInput>(createAlertRuleDraft())
  const { preview, previewLoading, previewCondition, resetPreview } = useAlertRulePreview(
    form,
    error
  )
  const source = computed(() => sources.value.find(item => item.id === form.dataSourceId))
  const operators = [
    {
      label: 'Is above',
      value: 'gt'
    },
    {
      label: 'Is above or equal',
      value: 'gte'
    },
    {
      label: 'Is below',
      value: 'lt'
    },
    {
      label: 'Is below or equal',
      value: 'lte'
    }
  ]

  async function edit(summary?: AlertRuleSummary) {
    await perform(async () => {
      const rule = summary ? await apiRequest<AlertRule>('alert-rules/' + summary.id) : undefined
      editing.value = rule
      Object.assign(
        form,
        createAlertRuleDraft(),
        rule
          ? cloneValue(rule)
          : {
              dataSourceId: sources.value[0]?.id ?? '',
              delivery: { method: 'in-app' }
            }
      )
      error.value = ''
      resetPreview()
      open.value = true
    })
  }

  const indicator = alertPresentation

  async function save() {
    await perform(async () => {
      const id = editing.value?.id
      await apiRequest(id ? 'alert-rules/' + id : 'alert-rules', {
        method: id ? 'PUT' : 'POST',
        body: alertRuleSchema.parse(form)
      })

      open.value = false
      await refresh()
      toast.add({
        title: 'Alert rule saved',
        description: 'Condition and notification settings have been saved.',
        color: 'success'
      })
    })
  }

  async function evaluate(rule: AlertRuleSummary) {
    evaluating.value = rule.id

    try {
      await perform(async () => {
        await apiRequest('alert-rules/' + rule.id + '/evaluate', { method: 'POST' })
        await refresh()
        toast.add({
          title: 'Alert rule evaluated',
          description: `The latest evaluation for ${rule.name} is available in its history.`
        })
      })
    } finally {
      evaluating.value = ''
    }
  }

  async function updateRule(rule: AlertRuleSummary, patch: Partial<AlertRuleInput>) {
    await perform(async () => {
      await apiRequest('alert-rules/' + rule.id, {
        method: 'PUT',
        body: alertRuleSchema.parse({
          ...(await apiRequest<AlertRule>('alert-rules/' + rule.id)),
          ...patch
        })
      })
      await refresh()
    })
  }

  async function remove() {
    if (!removing.value) {
      return
    }

    await perform(async () => {
      await apiRequest(
        'alert-rules/' + removing.value!.id + (lifecycle.value === 'deleted' ? '/permanent' : ''),
        { method: 'DELETE' }
      )
      removeOpen.value = false
      await refresh()
    })
  }

  async function showHistory(rule: AlertRuleSummary) {
    await perform(async () => {
      editing.value = await apiRequest<AlertRule>('alert-rules/' + rule.id)
      historyOpen.value = true
    })
  }

  async function restore(rule: AlertRuleSummary) {
    await perform(async () => {
      await apiRequest('alert-rules/' + rule.id + '/restore', { method: 'POST' })
      await refresh()
      toast.add({
        title: t('alerts.ruleRestored'),
        description: t('alerts.restoredPausedHint'),
        color: 'success'
      })
    })
  }

  function menu(rule: AlertRuleSummary) {
    if (lifecycle.value === 'deleted') {
      return canWrite.value
        ? [
            {
              label: t('common.restore'),
              icon: 'i-lucide-undo-2',
              onSelect: () => restore(rule)
            },
            {
              label: t('common.deletePermanently'),
              icon: 'i-lucide-trash-2',
              color: 'error' as const,
              onSelect: () => {
                removing.value = rule
                error.value = ''
                removeOpen.value = true
              }
            }
          ]
        : []
    }

    const muted = rule.muteUntil && Date.parse(rule.muteUntil) > Date.now()

    if (!canWrite.value) {
      return [
        {
          label: 'Evaluation history',
          icon: 'i-lucide-history',
          onSelect: () => showHistory(rule)
        }
      ]
    }

    return [
      {
        label: 'Edit alert rule',
        icon: 'i-lucide-pencil',
        onSelect: () => edit(rule)
      },
      {
        label: rule.enabled ? 'Pause evaluation' : 'Resume evaluation',
        icon: rule.enabled ? 'i-lucide-pause' : 'i-lucide-play',
        onSelect: () => updateRule(rule, { enabled: !rule.enabled })
      },
      {
        label: muted ? 'Unmute notifications' : 'Mute for 1 hour',
        icon: 'i-lucide-bell-off',
        onSelect: () =>
          updateRule(rule, {
            muteUntil: muted ? null : new Date(Date.now() + 3600_000).toISOString()
          })
      },
      {
        label: 'Evaluation history',
        icon: 'i-lucide-history',
        onSelect: () => showHistory(rule)
      },
      ...(canWrite.value
        ? [
            {
              label: t('common.moveToDeleted'),
              icon: 'i-lucide-trash-2',
              color: 'error' as const,
              onSelect: () => {
                removing.value = {
                  id: rule.id,
                  name: rule.name
                }
                error.value = ''
                removeOpen.value = true
              }
            }
          ]
        : [])
    ]
  }

  watch(open, (value) => {
    resetPreview()

    if (!value && route.query.new) {
      void router.replace({
        path: route.path,
        query: {
          ...route.query,
          new: undefined
        }
      })
    }
  })
  let openedFromRoute = false
  watch(
    () => [route.query.new, sources.value.length, alertHooks.value.length],
    () => {
      if (!route.query.new) {
        openedFromRoute = false
      }

      if (canWrite.value && !openedFromRoute && route.query.new && sources.value.length) {
        openedFromRoute = true
        edit()
      }
    },
    { immediate: true }
  )
  onMounted(() => {
    const timer = setInterval(() => {
      if (
        !open.value
        && !removeOpen.value
        && !busy.value
        && document.visibilityState === 'visible'
      ) {
        void refresh()
      }
    }, 15000)
    onScopeDispose(() => clearInterval(timer))
  })

  return {
    lifecycle,
    alerts,
    loadError,
    status,
    sources,
    sourcesError,
    alertHooksError,
    busy,
    error,
    search,
    stateFilter,
    open,
    removeOpen,
    historyOpen,
    editing,
    removing,
    evaluating,
    preview,
    previewLoading,
    form,
    source,
    operators,
    page,
    limit,
    total,
    edit,
    indicator,
    save,
    evaluate,
    previewCondition,
    remove,
    menu,
    alertRuleSchema,
    ranges
  }
}

const context = createFeatureContext(createAlertRules, 'AlertRules')
export const provideAlertRules = context.provide
export const useAlertRules = context.use
