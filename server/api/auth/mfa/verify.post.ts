import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'
import { clientIp, writeSession } from '~~/server/http/authentication'
import { validateBody } from '~~/server/http/request-validation'
import { mfaSignInSchema } from '#shared/domain/mfa'

export default defineApplicationHandler(async (event) => {
  const input = await validateBody(event, mfaSignInSchema)

  return writeSession(
    event,
    await getApplication().auth.completeMfaSignIn(
      input.challengeToken,
      input.code,
      clientIp(event),
      getHeader(event, 'user-agent') || 'Unknown browser'
    )
  )
})
