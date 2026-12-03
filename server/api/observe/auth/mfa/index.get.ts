import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'
import { requirePrincipal } from '~~/server/http/authentication'

export default defineApplicationHandler(event =>
  getApplication().mfa.status(requirePrincipal(event).user.id)
)
