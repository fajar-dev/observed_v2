import { notificationPreferencesSchema } from '#shared/domain/auth'
import { getApplication } from '~~/server/bootstrap/application'
import { requirePrincipal } from '~~/server/http/authentication'
import { validateBody } from '~~/server/http/request-validation'
import { defineApplicationHandler } from '~~/server/http/application-handler'

export default defineApplicationHandler(async event =>
  getApplication().auth.updateNotificationPreferences(
    requirePrincipal(event).user.id,
    await validateBody(event, notificationPreferencesSchema)
  )
)
