import type { MaybeRefOrGetter } from 'vue'

/** Shared creation prerequisite; an empty successful response differs from a loading failure. */
export function useDataSourceRequirement(showNotice: MaybeRefOrGetter<boolean> = false) {
  const { t } = useLocalization()

  const state = useDataSources()
  const { isAdmin } = useAuthentication()
  const hasDataSources = computed(() => state.data.value.length > 0)
  useNotice(() =>
    toValue(showNotice)
    && state.status.value === 'success'
    && !state.error.value
    && !hasDataSources.value
      ? {
          get title() {
            return t('dataSources.connectInfluxdb')
          },
          description: isAdmin.value
            ? t('dataSources.addAnInfluxdbDataSourceToCreateDashboardsAndAlerts')
            : t('dataSources.askAnAdministratorToConnectInfluxdbBeforeCreatingDashboardsAndAlerts'),
          color: 'warning',
          actions: isAdmin.value
            ? [
                {
                  get label() {
                    return t('dataSources.openConfiguration')
                  },
                  to: '/configuration'
                }
              ]
            : undefined
        }
      : undefined
  )

  return {
    ...state,
    hasDataSources
  }
}
