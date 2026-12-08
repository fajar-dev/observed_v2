import { getMethod, getRequestURL, getResponseStatus } from 'h3'
import type { H3Event } from 'h3'
import { getApplication } from '~~/server/bootstrap/application'
import { getApplicationLogger } from '~~/server/bootstrap/logging'
import { describeActivity } from '~~/server/features/activity/domain/activity-policy'
import { activityActorSchema } from '#shared/domain/activity'

/** Audit metadata only; never serialize a request/response, query, cookie, header, or raw error. */
export default defineNitroPlugin((app) => {
  const completed = new WeakSet<H3Event>()

  async function capture(event: H3Event, status = getResponseStatus(event)) {
    if (completed.has(event)) {
      return
    }

    const description = describeActivity(getRequestURL(event).pathname, getMethod(event))

    if (!description || (description.route === '/api/activity-logs' && status < 400)) {
      return
    }

    const parsed = activityActorSchema.safeParse(
      event.context.activityActor ?? event.context.principal?.user
    )

    // Only authentication attempts have a meaningful anonymous audit entry.
    if (!parsed.success && description.area !== 'authentication') {
      return
    }

    completed.add(event)

    try {
      await getApplication().activity.record({
        ...description,
        action:
          event.context.activityAction === 'signInChallenge'
            ? 'signInChallenge'
            : event.context.activityAction === 'providerLinked'
              ? 'providerLinked'
              : description.action,
        actor: parsed.success ? parsed.data : null,
        status,
        outcome: event.context.activityOutcome === 'failure' ? 'failure' : undefined
      })
    } catch {
      getApplicationLogger().write('error', 'activity.record_failed', {
        area: description.area,
        action: description.action
      })
      console.error('Activity log could not be saved.')
    }
  }

  app.hooks.hook('beforeResponse', async event => capture(event))
  app.hooks.hook('error', async (error, context) => {
    if (context.event) {
      await capture(context.event, (error as { statusCode?: number }).statusCode ?? 500)
    }
  })
})
