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
  const { data: alerts, error: loadError, status, refresh } = useAlertRuleRecords()
  const { data: sources, error: sourcesError } = useDataSources()
  const { data: alertHooks, error: alertHooksError } = useAlertHookOptions()
  const { busy, error, perform } = useAsyncAction()
  const toast = useNotifications()
  const route = useRoute()
  const router = useRouter()
  const search = ref('')
  const stateFilter = ref('all')
  const open = ref(false)
  const removeOpen = ref(false)
  const historyOpen = ref(false)
  const editing = ref<AlertRule>()
  const evaluating = ref('')
  const form = reactive<AlertRuleInput>(createAlertRuleDraft())
  const { preview, previewLoading, previewCondition, resetPreview } = useAlertRulePreview(
    form,
    error
  )
  const source = computed(() => sources.value.find(item => item.id === form.dataSourceId))
  const sourceOptions = computed(() =>
    sources.value.map(item => ({
      label: item.name,
      value: item.id
    }))
  )
  const hookOptions = (type: 'email' | 'telegram') =>
    alertHooks.value
      .filter(hook => hook.type === type && hook.recipientCount > 0)
      .map(item => ({
        label: item.name,
        value: item.id
      }))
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
  const filtered = computed(() =>
    alerts.value.filter(
      rule =>
        rule.name.toLowerCase().includes(search.value.toLowerCase())
        && (stateFilter.value === 'all' || indicator(rule).state === stateFilter.value)
    )
  )

  function edit(rule?: AlertRule) {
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

  async function evaluate(rule: AlertRule) {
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

  async function updateRule(rule: AlertRule, patch: Partial<AlertRuleInput>) {
    await perform(async () => {
      await apiRequest('alert-rules/' + rule.id, {
        method: 'PUT',
        body: alertRuleSchema.parse({
          ...rule,
          ...patch
        })
      })
      await refresh()
    })
  }

  async function remove() {
    if (!editing.value) {
      return
    }

    await perform(async () => {
      await apiRequest('alert-rules/' + editing.value!.id, { method: 'DELETE' })
      removeOpen.value = false
      await refresh()
    })
  }

  function menu(rule: AlertRule) {
    const muted = rule.muteUntil && Date.parse(rule.muteUntil) > Date.now()

    if (!canWrite.value) {
      return [
        {
          label: 'Evaluation history',
          icon: 'i-lucide-history',
          onSelect: () => {
            editing.value = rule
            historyOpen.value = true
          }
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
        onSelect: () => {
          editing.value = rule
          historyOpen.value = true
        }
      },
      ...(canWrite.value
        ? [
            {
              label: 'Remove',
              icon: 'i-lucide-trash-2',
              color: 'error' as const,
              onSelect: () => {
                editing.value = rule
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
    evaluating,
    preview,
    previewLoading,
    form,
    source,
    sourceOptions,
    hookOptions,
    operators,
    filtered,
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
