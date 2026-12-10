import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'
import {
  cookieOptions,
  oauthCallbackUrl,
  oauthCookie,
  requireAuthProvider,
  writeSession
} from '~~/server/http/authentication'

export default defineApplicationHandler(async (event) => {
  const provider = requireAuthProvider(event)
  const state = getCookie(event, oauthCookie)
  deleteCookie(event, oauthCookie, {
    ...cookieOptions(event),
    path: '/api/auth/oauth'
  })
  const callback = oauthCallbackUrl(event, provider)
  const url = new URL(callback)
  url.search = getRequestURL(event).search
  const result = await getApplication().oauth.complete({
    provider,
    callback,
    url,
    state,
    userAgent: getHeader(event, 'user-agent') || 'Unknown browser'
  })

  if (result.kind === 'failed') {
    event.context.activityOutcome = 'failure'

    if (result.linking) {
      event.context.activityAction = 'providerLinked'
    }

    return sendRedirect(event, result.linking ? '/profile?error=oauth' : '/sign-in?error=oauth')
  }

  if (result.kind === 'linked') {
    event.context.activityActor = result.user
    event.context.activityAction = 'providerLinked'

    return sendRedirect(event, '/profile?linked=1')
  }

  writeSession(event, result.credentials)

  return sendRedirect(event, '/')
})
