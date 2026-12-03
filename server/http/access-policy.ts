import type { Role } from '#shared/domain/auth'

export function isPublicAuthRoute(path: string, method: string) {
  return (
    (method === 'GET'
      && (path === 'auth/config'
        || path === 'auth/time-zone'
        || path === 'auth/session'
        || /^auth\/oauth\/(google|microsoft)(\/callback)?$/.test(path)))
      || (method === 'POST'
        && [
          'auth/sign-in',
          'auth/setup',
          'auth/refresh',
          'auth/sign-out',
          'auth/mfa/verify'
        ].includes(path))
  )
}

export function isAllowed(role: Role, path: string, method: string) {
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

  if (path === 'notifications' || path === 'notifications/stream') {
    return method === 'GET'
  }

  if (path === 'notifications/read') {
    return method === 'POST'
  }

  if (role === 'admin') {
    return true
  }

  if (path === 'users' || path.startsWith('users/')) {
    return false
  }

  if (path === 'smtp-accounts/options') {
    return method === 'GET'
  }

  if (path === 'smtp-accounts' || path.startsWith('smtp-accounts/')) {
    return false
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

  if (role === 'viewer') {
    return false
  }

  return /^(dashboards|dashboard-folders|dashboard-imports|alert-rules)(\/|$)/.test(path)
}
