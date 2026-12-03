import { notificationCursor } from '#shared/domain/notification'
import { defineApplicationHandler } from '~~/server/http/application-handler'
import { requirePrincipal, accessToken } from '~~/server/http/authentication'
import { sendEventStream } from '~~/server/http/event-stream'
import { getApplication } from '~~/server/bootstrap/application'

export default defineApplicationHandler((event) => {
  const userId = requirePrincipal(event).user.id
  const query = getQuery(event)
  const parsed = notificationCursor.safeParse(query.after ?? '0')

  if (!parsed.success) {
    throw createError({
      statusCode: 422,
      statusMessage: 'Invalid notification cursor'
    })
  }

  let cursor = query.after === undefined ? undefined : parsed.data
  const token = accessToken(event)!
  const services = getApplication()

  return sendEventStream(
    event,
    async () => {
      const principal = await services.auth.authenticate(token)
      services.httpPermissions.assertRoute(principal.user, 'notifications/stream', 'GET')
      const update = await services.notifications.update(userId, cursor)
      cursor = update.cursor

      return update
    },
    {
      event: 'notifications',
      interval: 2000
    }
  )
})
