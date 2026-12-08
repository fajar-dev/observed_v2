import { defineApplicationHandler } from '~~/server/http/application-handler'
import { signInSchema } from '#shared/domain/auth'
import { getApplication } from '~~/server/bootstrap/application'
import { validateBody } from '~~/server/http/request-validation'
import { clientIp, writeSession } from '~~/server/http/authentication'

export default defineApplicationHandler(async (event) => {
  const input = await validateBody(event, signInSchema)

  const response = await getApplication().auth.signIn(
    input.email,
    input.password,
    clientIp(event),
    getHeader(event, 'user-agent') || 'Unknown browser',
    input.rememberMe
  )

  if ('mfaRequired' in response) {
    event.context.activityAction = 'signInChallenge'

    return response
  }

  return writeSession(event, response)
})
