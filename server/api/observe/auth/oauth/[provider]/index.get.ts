import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'
import {
  accessToken,
  clientIp,
  cookieOptions,
  oauthCallbackUrl,
  oauthCookie,
  requireAuthProvider
} from '~~/server/http/authentication'

export default defineApplicationHandler(async (event) => {
  const provider = requireAuthProvider(event)
  const result = await getApplication().oauth.begin({
    provider,
    callback: oauthCallbackUrl(event, provider),
    ip: clientIp(event),
    linking: getQuery(event).link === '1',
    accessToken: accessToken(event)
  })
  setCookie(event, oauthCookie, result.state, {
    ...cookieOptions(event),
    path: '/api/observe/auth/oauth',
    maxAge: 600
  })

  return sendRedirect(event, result.url)
})
