export function useOverview() {
  const { user, isAdmin, canWrite } = useAuthentication()
  const { data: sources, error: sourcesError, status: sourcesStatus } = useDataSources()
  const {
    data: dashboards,
    error: dashboardsError,
    status: dashboardsStatus,
    refresh: refreshDashboards
  } = useDashboards()
  const { data: alerts, error: alertsError, status: alertsStatus } = useAlertRuleRecords()
  const {
    data: smtpAccounts,
    error: smtpAccountsError,
    status: smtpAccountsStatus
  } = useSmtpAccountOptions()
  const name = computed(() => user.value?.name.trim().split(/\s+/)[0])
  const greeting = computed(() =>
    name.value ? `Welcome back, ${name.value}` : 'Welcome to Observed'
  )
  const recent = computed(() =>
    [...dashboards.value].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 4)
  )
  const active = computed(() => alerts.value.filter(rule => rule.enabled))

  const summaries = computed(() => [
    {
      label: 'Dashboards',
      value: dashboards.value.length,
      hint: 'Saved dashboards',
      icon: 'i-lucide-layout-dashboard',
      loading: dashboardsStatus.value === 'pending',
      failed: !!dashboardsError.value
    },
    {
      label: 'Active rules',
      value: active.value.length,
      hint: 'Enabled alert rules',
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
    },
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

  return {
    canWrite,
    greeting,
    sources,
    dashboardsStatus,
    dashboardsError,
    refreshDashboards,
    recent,
    summaries
  }
}
