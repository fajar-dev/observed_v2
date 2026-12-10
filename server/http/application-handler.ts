import { createError, defineEventHandler, getMethod, getRequestURL } from 'h3'
import { getApplication } from '~~/server/bootstrap/application'
import { describeActivity } from '~~/server/features/activity/domain/activity-policy'
import type { ActivityMutation } from '~~/server/features/activity/domain/activity-mutations'
import type { EventHandler, EventHandlerRequest, EventHandlerResponse } from 'h3'
import { ApplicationError } from '~~/server/domain/application-error'

/** Translate application failures at the transport boundary; unexpected faults remain visible. */
export function defineApplicationHandler<
  Request extends EventHandlerRequest,
  Response extends EventHandlerResponse
>(handler: EventHandler<Request, Response>) {
  return defineEventHandler<Request, Promise<Response>>(async (event) => {
    try {
      if (!describeActivity(getRequestURL(event).pathname, getMethod(event))) {
        return await handler(event)
      }

      const mutations: ActivityMutation[] = []
      event.context.activityMutations = mutations

      return await getApplication().activityCapture.run(mutations, async () => await handler(event))
    } catch (error) {
      if (!(error instanceof ApplicationError)) {
        throw error
      }

      throw createError({
        statusCode: error.statusCode,
        statusMessage: error.statusMessage,
        data: error.data,
        cause: error.cause,
        unhandled: error.statusCode >= 500
      })
    }
  })
}
