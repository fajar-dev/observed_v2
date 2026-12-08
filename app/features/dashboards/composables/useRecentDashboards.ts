import { useStorage } from '@vueuse/core'
import { recentDashboardIdsSchema } from '#shared/domain/catalog'

/** Browser-local visit order is scoped to the signed-in account. */
export function useRecentDashboards() {
  const { user } = useAuthentication()
  const ids = useStorage<string[]>(
    computed(() => 'observed:recent-dashboards:' + (user.value?.id ?? 'anonymous')),
    [],
    undefined,
    {
      serializer: {
        read(value) {
          try {
            const parsed = recentDashboardIdsSchema.safeParse(JSON.parse(value))

            return parsed.success ? parsed.data : []
          } catch {
            return []
          }
        },
        write: JSON.stringify
      },
      onError: () => {}
    }
  )

  function record(id: string) {
    if (!user.value || !recentDashboardIdsSchema.safeParse([id]).success) {
      return
    }

    ids.value = [id, ...ids.value.filter(value => value !== id)].slice(0, 20)
  }

  return {
    ids,
    record
  }
}
