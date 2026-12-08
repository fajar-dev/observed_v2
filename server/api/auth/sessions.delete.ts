import { defineApplicationHandler } from '~~/server/http/application-handler'
import { sessionRevocationSchema } from '#shared/domain/auth'
import { getApplication } from '~~/server/bootstrap/application'
import { requirePrincipal, clearSessionCookies } from '~~/server/http/authentication'
import { validateBody } from '~~/server/http/request-validation'

export default defineApplicationHandler(async (event) => {
  const { id } = await validateBody(event, sessionRevocationSchema)
  const { user, sessionId } = requirePrincipal(event)
  await getApplication().auth.revokeSession(user.id, id)

  if (!id || id === sessionId) {
    clearSessionCookies(event)
  }

  return { ok: true }
})
