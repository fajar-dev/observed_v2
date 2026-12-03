import { defineApplicationHandler } from '~~/server/http/application-handler'
import { z } from 'zod'
import { getApplication } from '~~/server/bootstrap/application'
import { requirePrincipal, clearSessionCookies } from '~~/server/http/authentication'
import { validateBody } from '~~/server/http/request-validation'

export default defineApplicationHandler(async (event) => {
  const { id } = await validateBody(event, z.object({ id: z.uuid().optional() }))
  const { user, sessionId } = requirePrincipal(event)
  await getApplication().auth.revokeSession(user.id, id)

  if (!id || id === sessionId) {
    clearSessionCookies(event)
  }

  return { ok: true }
})
