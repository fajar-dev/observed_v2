import { alertPresentation } from '~/features/alerts/domain/alert-presentation'

export function useOverview() {
  const { user, isAdmin } = useAuthentication()
  const access = useAccessPermissions()
  const { data: sources, error: sourcesError, status: sourcesStatus } = useDataSources()
  const {
    data: dashboards,
    error: dashboardsError,
    status: dashboardsStatus,
    refresh: refreshDashboards
  } = useDashboards()
  const {
    data: alerts,
    error: alertsError,
    status: alertsStatus,
    refresh: refreshAlerts
  } = useAlertRuleRecords()
  const {
    data: smtpAccounts,
    error: smtpAccountsError,
    status: smtpAccountsStatus
  } = useSmtpAccountOptions()
  const { snapshot, loading: activityLoading } = useAlertNotifications()
  const name = computed(() => user.value?.name.trim().split(/\s+/)[0])
  const greeting = computed(() =>
    name.value ? `Welcome back, ${name.value}` : 'Welcome to Observed'
  )
  const recent = computed(() =>
    [...dashboards.value].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 4)
  )
  const active = computed(() => alerts.value.filter(rule => rule.enabled))

  const alertState = alertPresentation

  const attention = computed(() =>
    active.value
      .filter(rule => rule.evaluation?.state !== 'normal')
      .sort(
        (a, b) =>
          alertState(a).priority - alertState(b).priority || a.name.localeCompare(b.name, 'en')
      )
  )
  const activity = computed(() => snapshot.value.items.slice(0, 4))
  const sourceNames = computed(() =>
    Object.fromEntries(sources.value.map(source => [source.id, source.name]))
  )
  const summaries = computed(() => [
    ...(access.canViewDashboards.value
      ? [
          {
            label: 'Dashboards',
            value: dashboards.value.length,
            hint: 'Available to your account',
            icon: 'i-lucide-panels-top-left',
            loading: dashboardsStatus.value === 'pending',
            failed: !!dashboardsError.value
          }
        ]
      : []),
    ...(access.canViewAlerts.value
      ? [
          {
            label: 'Active rules',
            value: active.value.length,
            hint: 'Enabled threshold rules',
            icon: 'i-lucide-activity',
            loading: alertsStatus.value === 'pending',
            failed: !!alertsError.value
          },
          {
            label: 'SMTP accounts',
            value: smtpAccounts.value.length,
            hint: 'Available email sender accounts',
            icon: 'i-lucide-mail',
            loading: smtpAccountsStatus.value === 'pending',
            failed: !!smtpAccountsError.value
          }
        ]
      : []),
    ...(isAdmin.value
      ? [
          {
            label: 'Data sources',
            value: sources.value.length,
            hint: 'Configured InfluxDB connections',
            icon: 'i-lucide-database',
            loading: sourcesStatus.value === 'pending',
            failed: !!sourcesError.value
          }
        ]
      : [])
  ])
  useErrorToast(
    () =>
      sourcesError.value || dashboardsError.value || alertsError.value || smtpAccountsError.value,
    'Could not load home'
  )
  onMounted(() => {
    const timer = setInterval(() => {
      if (
        document.visibilityState === 'visible'
        && access.canViewAlerts.value
        && alertsStatus.value !== 'pending'
      ) {
        void refreshAlerts()
      }
    }, 30000)
    onScopeDispose(() => clearInterval(timer))
  })

  return {
    ...access,
    isAdmin,
    greeting,
    sources,
    sourcesStatus,
    sourcesError,
    dashboardsStatus,
    dashboardsError,
    refreshDashboards,
    alertsStatus,
    alertsError,
    refreshAlerts,
    recent,
    active,
    attention,
    activity,
    activityLoading,
    sourceNames,
    alertState,
    summaries
  }
}
