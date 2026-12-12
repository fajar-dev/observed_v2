import type { AuthUser, Role } from '#shared/domain/auth'
import { canEdit } from '../../shared/domain/auth'
import { ApplicationError } from '../domain/application-error'

export function isPublicApiRoute(path: string, method: string) {
  return (
    (method === 'GET'
      && (path === 'auth/config'
        || path === 'config'
        || path === 'auth/session'
        || /^auth\/sso\/(google|microsoft|oidc|saml)(\/(callback|metadata))?$/.test(path)))
      || (method === 'POST'
        && [
          'auth/sign-in',
          'auth/setup',
          'auth/refresh',
          'auth/sign-out',
          'auth/mfa/verify'
        ].includes(path))
        || (method === 'POST' && /^auth\/sso\/saml\/callback$/.test(path))
  )
}

export function isAllowed(role: Role, path: string, method: string) {
  if (path === 'auth-providers' || /^auth-providers\/[^/]+$/.test(path)) {
    return role === 'admin' && ['GET', 'PUT'].includes(method)
  }

  if (path === 'activity-logs') {
    return role === 'admin' && method === 'GET'
  }

  if (path === 'auth/mfa') {
    return method === 'GET'
  }

  if (
    ['auth/mfa/enroll', 'auth/mfa/confirm', 'auth/mfa/disable', 'auth/mfa/recovery-codes'].includes(
      path
    )
  ) {
    return method === 'POST'
  }

  if (path.startsWith('auth/')) {
    return path === 'auth/notification-preferences'
      ? method === 'PUT'
      : ['auth/me', 'auth/profile', 'auth/providers', 'auth/sessions'].includes(path)
  }

  if (path === 'notifications' || path.startsWith('notifications/')) {
    return method === 'GET' && ['notifications', 'notifications/stream'].includes(path)
  }

  if (path === 'users' || path.startsWith('users/')) {
    return (
      role === 'admin'
      && (path === 'users'
        ? ['GET', 'POST'].includes(method)
        : /^users\/[^/]+$/.test(path) && ['GET', 'PUT', 'DELETE'].includes(method))
    )
  }

  if (path === 'dashboard-folders' || path.startsWith('dashboard-folders/')) {
    return method === 'GET' || role === 'admin'
  }

  if (role === 'admin') {
    return true
  }

  if (path === 'overview') {
    return method === 'GET'
  }

  if (path === 'alert-hooks/options') {
    return method === 'GET'
  }

  if (path === 'alert-hooks' || path.startsWith('alert-hooks/')) {
    return false
  }

  if (method === 'GET' && /^queries\/results\/[^/]+$/.test(path)) {
    return true
  }

  if (method === 'GET') {
    return /^(dashboards|dashboard-folders|data-sources|alert-rules)(\/|$)/.test(path)
  }

  if (
    method === 'POST'
    && (path === 'queries'
      || path === 'variables/resolve'
      || /^dashboards\/[^/]+\/diagnostics$/.test(path))
  ) {
    return true
  }

  if (!canEdit(role)) {
    return false
  }

  return /^(dashboards|dashboard-folders|dashboard-imports|alert-rules)(\/|$)/.test(path)
}

/** API keys have administrative resource access, without a personal browser identity. */
export function isApiKeyAllowed(path: string, method: string) {
  return (
    ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD'].includes(method)
    && /^(config|overview|dashboards|dashboard-imports|dashboard-folders|alert-rules|data-sources|alert-hooks|auth-providers|users|activity-logs|notifications|variables|queries)(\/|$)/.test(
      path
    )
    && isAllowed('admin', path, method)
  )
}

/** Enforce the same role capabilities for every authenticated HTTP request. */
export class HttpAccessPolicy {
  assertApiKeyRoute(path: string, method: string) {
    if (!isApiKeyAllowed(path, method)) {
      throw new ApplicationError({
        statusCode: 403,
        statusMessage: 'API keys cannot access personal authentication endpoints'
      })
    }
  }

  assertRoute(user: Pick<AuthUser, 'role'>, path: string, method: string) {
    if (!isAllowed(user.role, path, method)) {
      throw new ApplicationError({
        statusCode: 403,
        statusMessage: 'Your role does not allow this action'
      })
    }
  }
}
