export function useOverview() {
  const { t } = useLocalization()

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
    name.value ? t('overview.welcomeBack', { value1: name.value }) : t('overview.welcomeToObserved')
  )
  const recent = computed(() =>
    [...dashboards.value].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 4)
  )
  const active = computed(() => alerts.value.filter(rule => rule.enabled))

  const summaries = computed(() => [
    {
      get label() {
        return t('overview.dashboards')
      },
      value: dashboards.value.length,
      get hint() {
        return t('overview.savedDashboards')
      },
      icon: 'i-lucide-layout-dashboard',
      loading: dashboardsStatus.value === 'pending',
      failed: !!dashboardsError.value
    },
    {
      get label() {
        return t('overview.activeRules')
      },
      value: active.value.length,
      get hint() {
        return t('overview.enabledAlertRules')
      },
      icon: 'i-lucide-activity',
      loading: alertsStatus.value === 'pending',
      failed: !!alertsError.value
    },
    {
      get label() {
        return t('overview.smtpAccounts')
      },
      value: smtpAccounts.value.length,
      get hint() {
        return t('overview.availableEmailSenderAccounts')
      },
      icon: 'i-lucide-mail',
      loading: smtpAccountsStatus.value === 'pending',
      failed: !!smtpAccountsError.value
    },
    ...(isAdmin.value
      ? [
          {
            get label() {
              return t('overview.dataSources')
            },
            value: sources.value.length,
            get hint() {
              return t('overview.configuredInfluxdbConnections')
            },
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
    () => t('overview.couldNotLoadHome')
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
