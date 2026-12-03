import { defineApplicationHandler } from '~~/server/http/application-handler'
import { profileSchema } from '#shared/domain/auth'
import { getApplication } from '~~/server/bootstrap/application'
import { requirePrincipal, clearSessionCookies } from '~~/server/http/authentication'
import { validateBody } from '~~/server/http/request-validation'

export default defineApplicationHandler(async (event) => {
  const input = await validateBody(event, profileSchema)
  const user = await getApplication().auth.updateProfile(requirePrincipal(event).user.id, input)

  if (input.password) {
    clearSessionCookies(event)
  }

  return user
})
