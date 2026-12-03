import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'
import { requirePrincipal } from '~~/server/http/authentication'
import { validateBody } from '~~/server/http/request-validation'
import { mfaPasswordSchema } from '#shared/domain/mfa'

export default defineApplicationHandler(async (event) => {
  const input = await validateBody(event, mfaPasswordSchema)

  return getApplication().mfa.enroll(requirePrincipal(event).user.id, input.password)
})
