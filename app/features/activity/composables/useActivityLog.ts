import type { ActivityEntry } from '#shared/domain/activity'

export function useActivityLog() {
  const area = ref('all')
  const outcome = ref('all')
  const collection = useServerCollection<ActivityEntry>(
    'activity-logs',
    computed(() => ({
      area: area.value === 'all' ? undefined : area.value,
      outcome: outcome.value === 'all' ? undefined : outcome.value
    }))
  )
  const selected = ref<ActivityEntry>()

  return {
    ...collection,
    area,
    outcome,
    selected
  }
}
