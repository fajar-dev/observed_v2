import { defineApplicationHandler } from '~~/server/http/application-handler'
import { userInputSchema } from '#shared/domain/auth'
import { getApplication } from '~~/server/bootstrap/application'
import { requirePrincipal } from '~~/server/http/authentication'
import { validateBody, resourceId } from '~~/server/http/request-validation'

export default defineApplicationHandler(async event =>
  getApplication().auth.saveUser(
    await validateBody(event, userInputSchema),
    requirePrincipal(event).user.id,
    resourceId(event)
  )
)
