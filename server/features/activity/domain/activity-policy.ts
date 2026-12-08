import { z } from 'zod'
import type { ActivityEntry } from '#shared/domain/activity'

const areas: Record<string, ActivityEntry['area']> = {
  'auth': 'authentication',
  'dashboards': 'dashboard',
  'dashboard-imports': 'dashboard',
  'alert-rules': 'alert',
  'data-sources': 'source',
  'alert-hooks': 'hook',
  'users': 'user',
  'dashboard-folders': 'folder',
  'queries': 'query',
  'variables': 'query',
  'notifications': 'notification',
  'overview': 'overview',
  'activity-logs': 'account'
}
const segments = new Set([
  'sign-in',
  'sign-out',
  'setup',
  'mfa',
  'verify',
  'enroll',
  'confirm',
  'disable',
  'recovery-codes',
  'profile',
  'me',
  'providers',
  'notification-preferences',
  'sessions',
  'oauth',
  'google',
  'microsoft',
  'callback',
  'options',
  'schema',
  'test',
  'preview',
  'evaluate',
  'pause',
  'mute',
  'history',
  'versions',
  'restore',
  'restore-import',
  'diagnostics',
  'resolve'
])
const uuid = z.uuid()

/** Only known route segments/UUIDs are admitted; query strings and request bodies are never read. */
export function describeActivity(pathname: string, method: string) {
  if (
    !['GET', 'POST', 'PUT', 'DELETE', 'PATCH'].includes(method)
    || !pathname.startsWith('/api/')
  ) {
    return
  }

  const parts = pathname.slice(5).replace(/\/$/, '').split('/')
  const root = parts[0]!

  if (
    !areas[root]
    || parts.slice(1).some(part => !segments.has(part) && !uuid.safeParse(part).success)
  ) {
    return
  }

  // Session renewal and streaming/polling are lifecycle traffic, not new user actions.
  if (root === 'auth' && ['session', 'refresh', 'config', 'time-zone'].includes(parts[1]!)) {
    return
  }

  if (root === 'notifications' || parts.at(-1) === 'options') {
    return
  }

  let action =
    method === 'GET'
      ? parts.length === 1
        ? 'list'
        : 'view'
      : method === 'DELETE'
        ? 'delete'
        : method === 'POST'
          ? 'create'
          : 'update'
  const end = parts.at(-1)!
  const special: Record<string, string> = {
    'sign-in': 'signIn',
    'sign-out': 'signOut',
    'setup': 'setup',
    'verify': 'verifyMfa',
    'enroll': 'enrollMfa',
    'confirm': 'confirmMfa',
    'disable': 'disableMfa',
    'recovery-codes': 'replaceRecoveryCodes',
    'preview': 'preview',
    'evaluate': 'evaluate',
    'test': 'test',
    'pause': 'pause',
    'mute': 'mute',
    'restore': 'restore',
    'restore-import': 'restore',
    'diagnostics': 'diagnose',
    'resolve': 'resolveVariables'
  }
  action = special[end] ?? action

  if (root === 'queries') {
    action = 'query'
  }

  if (root === 'dashboard-imports') {
    action = 'import'
  }

  if (parts.includes('oauth')) {
    action = end === 'callback' ? 'providerSignIn' : 'providerStart'
  }

  return {
    area:
      root === 'auth' && parts[1] === 'notification-preferences'
        ? ('notification' as const)
        : root === 'auth'
          && ['profile', 'me', 'providers', 'notification-preferences', 'sessions'].includes(
            parts[1]!
          )
          ? ('account' as const)
          : areas[root]!,
    action,
    route: '/api/' + parts.map(part => (uuid.safeParse(part).success ? ':id' : part)).join('/'),
    resourceId: parts.find(part => uuid.safeParse(part).success) ?? null,
    method: method as ActivityEntry['method']
  }
}
