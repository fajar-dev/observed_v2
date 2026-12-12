import type { OverviewSummary } from '#shared/domain/catalog'

export function useOverview() {
  const { t } = useLocalization()
  const { user, isAdmin, canWrite } = useAuthentication()
  const api = useApiRequest()
  const { ids } = useRecentDashboards()
  const { data, error, status, refresh } = useAsyncData(
    computed(() => 'observe:overview:' + user.value?.id + ':' + ids.value.join(',')),
    (_app, { signal }) =>
      api<OverviewSummary>('overview', {
        query: { recent: ids.value.join(',') },
        signal
      }),
    { server: false }
  )
  const name = computed(() => user.value?.name.trim().split(/\s+/)[0])
  const greeting = computed(() =>
    name.value ? t('overview.welcomeBack', { value1: name.value }) : t('overview.welcomeToObserved')
  )
  const summaries = computed(() =>
    [
      {
        label: t('overview.dashboards'),
        value: data.value?.dashboards ?? 0,
        hint: t('overview.savedDashboards'),
        icon: 'i-lucide-layout-dashboard'
      },
      {
        label: t('overview.activeRules'),
        value: data.value?.activeRules ?? 0,
        hint: t('overview.enabledAlertRules'),
        icon: 'i-lucide-activity'
      },
      {
        label: t('overview.alertHooks'),
        value: data.value?.alertHooks ?? 0,
        hint: t('overview.configuredAlertHooks'),
        icon: 'i-lucide-webhook'
      },
      ...(isAdmin.value
        ? [
            {
              label: t('overview.dataSources'),
              value: data.value?.dataSources ?? 0,
              hint: t('overview.configuredInfluxdbConnections'),
              icon: 'i-lucide-database'
            }
          ]
        : [])
    ].map(item => ({
      ...item,
      loading: status.value === 'pending',
      failed: !!error.value
    }))
  )
  useErrorToast(error, () => t('overview.couldNotLoadHome'))

  return {
    canWrite,
    greeting,
    hasDataSources: computed(() => !!data.value?.dataSources),
    dashboardsStatus: status,
    dashboardsError: error,
    refreshDashboards: refresh,
    recent: computed(() => data.value?.recent ?? []),
    summaries
  }
}
