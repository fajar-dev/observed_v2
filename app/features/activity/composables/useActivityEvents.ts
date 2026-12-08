import { activityInteractionSchema } from '#shared/domain/activity'
import type { z } from 'zod'

/** Browser-only downloads report a bounded action, never filenames or downloaded contents. */
export function useActivityEvents() {
  const api = useApiRequest()
  const route = useRoute()

  function record(
    action: z.infer<typeof activityInteractionSchema>['action'],
    resourceId?: string
  ) {
    const id = resourceId ?? String(route.params.id ?? '')
    const input = activityInteractionSchema.safeParse({
      action,
      ...(id && id !== 'new' ? { resourceId: id } : {})
    })

    if (input.success) {
      void api('activity-logs/events', {
        method: 'POST',
        body: input.data
      }).catch(() => {})
    }
  }

  return { record }
}
