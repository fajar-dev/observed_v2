import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'
import { authProviderId } from '~~/server/http/auth-provider-id'
import { authProviderInputSchema } from '#shared/domain/auth-provider'
import { validateBody } from '~~/server/http/request-validation'

export default defineApplicationHandler(async event =>
  getApplication().authProviders.save(
    await validateBody(event, authProviderInputSchema),
    authProviderId(event)
  )
)
