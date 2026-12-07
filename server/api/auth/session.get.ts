import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'
import { accessToken, refreshCookie } from '~~/server/http/authentication'

export default defineApplicationHandler(async (event) => {
  const token = accessToken(event)

  if (token) {
    try {
      const principal = await getApplication().auth.authenticate(token)

      return {
        user: principal.user,
        canRefresh: true
      }
    } catch (error) {
      if ((error as { statusCode?: number }).statusCode !== 401) {
        throw error
      }
    }
  }

  return {
    user: null,
    canRefresh: Boolean(getCookie(event, refreshCookie))
  }
})
