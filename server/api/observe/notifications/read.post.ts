import { notificationReadSchema } from '#shared/domain/notification'
import { validateBody } from '~~/server/http/request-validation'
import { defineApplicationHandler } from '~~/server/http/application-handler'
import { requirePrincipal } from '~~/server/http/authentication'
import { getApplication } from '~~/server/bootstrap/application'

export default defineApplicationHandler(async (event) => {
  await getApplication().notifications.markRead(
    requirePrincipal(event).user.id,
    await validateBody(event, notificationReadSchema)
  )

  return { saved: true }
})
