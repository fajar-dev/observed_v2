import {
  createError,
  deleteCookie,
  getCookie,
  getHeader,
  getRequestIP,
  getRouterParam,
  getRequestURL,
  setCookie
} from 'h3'
import type { H3Event } from 'h3'
import type { AuthProvider, AuthUser } from '#shared/domain/auth'
import type { SessionCredentials } from '~~/server/features/auth/domain/authentication.ports'

const accessCookie = 'observe_access'
export const refreshCookie = 'observe_refresh'
export const oauthCookie = 'observe_oauth'
export function oauthCallbackUrl(event: H3Event, provider: AuthProvider) {
  return (
    getRequestURL(event, {
      xForwardedHost: true,
      xForwardedProto: true
    }).origin + `/api/auth/oauth/${provider}/callback`
  )
}

export function cookieOptions(event: H3Event) {
  return {
    httpOnly: true,
    secure: getRequestURL(event, { xForwardedProto: true }).protocol === 'https:',
    sameSite: 'lax' as const
  }
}

export function clearSessionCookies(event: H3Event) {
  deleteCookie(event, oauthCookie, {
    ...cookieOptions(event),
    path: '/api/auth/oauth'
  })
  deleteCookie(event, accessCookie, {
    ...cookieOptions(event),
    path: '/'
  })
  deleteCookie(event, refreshCookie, {
    ...cookieOptions(event),
    path: '/api/auth'
  })
}

export function writeSession(event: H3Event, session: SessionCredentials) {
  event.context.activityActor = session.user
  setCookie(event, accessCookie, session.accessToken, {
    ...cookieOptions(event),
    path: '/',
    ...(session.rememberMe ? { maxAge: 600 } : {})
  })
  setCookie(event, refreshCookie, session.refreshToken, {
    ...cookieOptions(event),
    path: '/api/auth',
    // Browser persistence is renewed on every rotation, independently of server session validity.
    ...(session.rememberMe ? { expires: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000) } : {})
  })

  return {
    user: session.user,
    accessToken: session.accessToken,
    expiresIn: 600
  }
}

export function accessToken(event: H3Event) {
  const authorization = getHeader(event, 'authorization')

  return authorization?.startsWith('Bearer ')
    ? authorization.slice(7)
    : getCookie(event, accessCookie)
}

export function requirePrincipal(event: H3Event): {
  user: AuthUser
  sessionId: string
} {
  if (!event.context.principal) {
    throw createError({
      statusCode: 401,
      statusMessage: 'Authentication required'
    })
  }

  return event.context.principal
}

export function clientIp(event: H3Event) {
  return getRequestIP(event, { xForwardedFor: true }) || 'unknown'
}

export function requireAuthProvider(event: H3Event): AuthProvider {
  const provider = getRouterParam(event, 'provider')

  if (provider !== 'google' && provider !== 'microsoft') {
    throw createError({ statusCode: 404 })
  }

  return provider
}
