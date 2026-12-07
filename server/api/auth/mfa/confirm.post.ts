import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'
import { requirePrincipal } from '~~/server/http/authentication'
import { validateBody } from '~~/server/http/request-validation'
import { mfaConfirmSchema } from '#shared/domain/mfa'

export default defineApplicationHandler(async (event) => {
  const input = await validateBody(event, mfaConfirmSchema)
  const principal = requirePrincipal(event)

  return getApplication().mfa.confirm(principal.user.id, principal.sessionId, input.code)
})
