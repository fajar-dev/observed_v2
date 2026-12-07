import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'
import { clearSessionCookies, refreshCookie, writeSession } from '~~/server/http/authentication'

export default defineApplicationHandler(async (event) => {
  try {
    return writeSession(
      event,
      await getApplication().auth.refresh(getCookie(event, refreshCookie) || '')
    )
  } catch (error) {
    if ((error as { statusCode?: number }).statusCode === 401) {
      clearSessionCookies(event)
    }

    throw error
  }
})
