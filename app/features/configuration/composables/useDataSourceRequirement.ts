import type { MaybeRefOrGetter } from 'vue'

/** Shared creation prerequisite; an empty successful response differs from a loading failure. */
export function useDataSourceRequirement(showNotice: MaybeRefOrGetter<boolean> = false) {
  const state = useDataSources()
  const { isAdmin } = useAuthentication()
  const hasDataSources = computed(() => state.data.value.length > 0)
  useNotice(() =>
    toValue(showNotice)
    && state.status.value === 'success'
    && !state.error.value
    && !hasDataSources.value
      ? {
          title: 'Connect InfluxDB',
          description: isAdmin.value
            ? 'Add an InfluxDB data source to create dashboards and alerts.'
            : 'Ask an administrator to connect InfluxDB before creating dashboards and alerts.',
          color: 'warning',
          actions: isAdmin.value
            ? [
                {
                  label: 'Open Configuration',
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
