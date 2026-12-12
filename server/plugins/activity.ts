import { externalPrincipal } from '~~/server/http/authentication'
import { getMethod, getRequestURL, getResponseStatus } from 'h3'
import type { H3Event } from 'h3'
import { getApplication } from '~~/server/bootstrap/application'
import { getApplicationLogger } from '~~/server/bootstrap/logging'
import { describeActivity } from '~~/server/features/activity/domain/activity-policy'
import type { ActivityMutation } from '~~/server/features/activity/domain/activity-mutations'
import { activityActorSchema } from '#shared/domain/activity'

/** Login outcomes and committed user changes only; never serialize whole requests or errors. */
export default defineNitroPlugin((app) => {
  const completed = new WeakSet<H3Event>()

  async function capture(event: H3Event, status = getResponseStatus(event)) {
    const description = describeActivity(getRequestURL(event).pathname, getMethod(event))

    if (completed.has(event) || !description) {
      return
    }

    completed.add(event)
    const actor = activityActorSchema.safeParse(
      externalPrincipal(event)?.actor
      ?? event.context.activityActor
      ?? event.context.principal?.user
    )
    const failure = status >= 400 || event.context.activityOutcome === 'failure'
    const login =
      description.action === 'signIn'
      && !externalPrincipal(event)
      && !['signInChallenge', 'providerLinked'].includes(event.context.activityAction)
    const mutations: ActivityMutation[] = !failure ? (event.context.activityMutations ?? []) : []

    try {
      const activity = getApplication().activity

      if (login) {
        await activity.record({
          ...description,
          actor: actor.success ? actor.data : null,
          status,
          outcome: failure ? 'failure' : 'success',
          changes: []
        })
      }

      if (actor.success) {
        for (const mutation of mutations) {
          await activity.record({
            ...description,
            ...mutation,
            area:
              description.area === 'account' && mutation.area === 'user'
                ? 'account'
                : mutation.area,
            actor: actor.data,
            status
          })
        }
      }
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
