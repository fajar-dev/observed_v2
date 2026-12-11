import {
  deleteCookie,
  getCookie,
  getHeader,
  getQuery,
  getRequestURL,
  sendRedirect,
  setCookie
} from 'h3'
import type { H3Event } from 'h3'
import { getApplication } from '~~/server/bootstrap/application'
import {
  accessToken,
  clientIp,
  cookieOptions,
  federationCookie,
  requireAuthProvider,
  writeSession
} from './authentication'
import { z } from 'zod'
import { validateBody } from './request-validation'

export async function beginFederation(event: H3Event, protocol?: 'oidc' | 'saml') {
  const result = await getApplication().federation.begin({
    provider: requireAuthProvider(event),
    protocol,
    ip: clientIp(event),
    linking: getQuery(event).link === '1',
    accessToken: accessToken(event)
  })
  setCookie(event, federationCookie(result.id), result.browserToken, {
    ...cookieOptions(event),
    secure: result.secure,
    sameSite: result.saml ? 'none' : 'lax',
    path: '/api/auth',
    maxAge: 600
  })

  return sendRedirect(event, result.url)
}

export async function completeFederation(event: H3Event, protocol: 'oidc' | 'saml') {
  const provider = requireAuthProvider(event)
  const body =
    protocol === 'saml'
      ? await validateBody(
          event,
          z.object({
            RelayState: z.uuid(),
            SAMLResponse: z.string().min(1).max(1000000)
          }),
          'form'
        )
      : undefined
  const state = body?.RelayState ?? String(getQuery(event).state ?? '')
  const id = z.uuid().safeParse(state).success ? state : ''
  const browserToken = id ? getCookie(event, federationCookie(id)) : undefined

  if (id) {
    deleteCookie(event, federationCookie(id), { path: '/api/auth' })
  }

  const result = await getApplication().federation.complete({
    provider,
    protocol,
    state,
    browserToken,
    query: getRequestURL(event).search,
    samlResponse: body?.SAMLResponse,
    userAgent: getHeader(event, 'user-agent') ?? 'Unknown browser'
  })

  if (result.kind === 'failed') {
    event.context.activityOutcome = 'failure'

    if (result.linking) {
      event.context.activityAction = 'providerLinked'
    }

    return sendRedirect(event, result.linking ? '/profile?error=sso' : '/sign-in?error=sso', 303)
  }

  if (result.kind === 'linked') {
    event.context.activityActor = result.user
    event.context.activityAction = 'providerLinked'

    return sendRedirect(event, '/profile?linked=1', 303)
  }

  writeSession(event, result.credentials)

  return sendRedirect(event, '/', 303)
}
