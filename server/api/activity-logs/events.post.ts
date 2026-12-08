import { activityInteractionSchema, activityActorSchema } from '#shared/domain/activity'
import { getApplication } from '~~/server/bootstrap/application'
import { defineApplicationHandler } from '~~/server/http/application-handler'
import { requirePrincipal } from '~~/server/http/authentication'
import { validateBody } from '~~/server/http/request-validation'

export default defineApplicationHandler(async (event) => {
  const input = await validateBody(event, activityInteractionSchema)
  const { user } = requirePrincipal(event)
  await getApplication().activity.record({
    actor: activityActorSchema.parse(user),
    area: input.action === 'exportCsv' ? 'query' : 'dashboard',
    action: input.action,
    resourceId: input.resourceId ?? null,
    method: 'POST',
    route: '/api/activity-logs/events',
    status: 200
  })

  return { ok: true }
})
