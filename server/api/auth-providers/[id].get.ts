import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'
import { authProviderId } from '~~/server/http/auth-provider-id'

export default defineApplicationHandler(event =>
  getApplication().authProviders.detail(authProviderId(event))
)
