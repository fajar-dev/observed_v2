import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'
import { accessToken, clearSessionCookies, refreshCookie } from '~~/server/http/authentication'

export default defineApplicationHandler(async (event) => {
  const { auth } = getApplication()

  try {
    await auth.signOut(getCookie(event, refreshCookie))
    const token = accessToken(event)

    if (token) {
      const principal = await auth.authenticate(token).catch(() => undefined)

      if (principal) {
        await auth.revokeSession(principal.user.id, principal.sessionId)
      }
    }
  } finally {
    clearSessionCookies(event)
  }

  return { ok: true }
})
