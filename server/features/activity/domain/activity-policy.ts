import { z } from 'zod'
import type { ActivityEntry } from '#shared/domain/activity'

const uuid = z.uuid()
const resources: Record<string, ActivityEntry['area']> = {
  'dashboards': 'dashboard',
  'alert-rules': 'alert',
  'data-sources': 'source',
  'alert-hooks': 'hook',
  'users': 'user',
  'auth-providers': 'authProvider',
  'dashboard-folders': 'folder'
}

/** Explicit login/mutation allowlist; reads, queries, previews and exports are excluded. */
export function describeActivity(pathname: string, method: string) {
  const parts = pathname.replace(/\/$/, '').split('/').slice(2)

  if (!pathname.startsWith('/api/') || !['GET', 'POST', 'PUT', 'DELETE'].includes(method)) {
    return
  }

  const root = parts[0]!
  const login =
    (root === 'auth'
      && method === 'POST'
      && ['sign-in', 'mfa/verify'].includes(parts.slice(1).join('/')))
    || (method === 'GET'
      && /^auth\/sso\/(google|microsoft|oidc|saml)\/callback$/.test(parts.join('/')))
  const samlLogin = method === 'POST' && /^auth\/sso\/saml\/callback$/.test(parts.join('/'))
  const providerMutation =
    root === 'auth-providers'
    && ((parts.length === 1 && method === 'POST')
      || (parts.length === 2
        && ['PUT'].includes(method)
        && ['google', 'microsoft', 'oidc', 'saml'].includes(parts[1]!)))
  const mutation =
    resources[root]
    && ((parts.length === 1 && method === 'POST')
      || (parts.length === 2
        && uuid.safeParse(parts[1]).success
        && ['PUT', 'DELETE'].includes(method))
      || (['dashboards', 'alert-rules'].includes(root)
        && uuid.safeParse(parts[1]).success
        && parts.length === 3
        && ((method === 'POST' && parts[2] === 'restore')
          || (method === 'DELETE' && parts[2] === 'permanent')))
        || (uuid.safeParse(parts[1]).success
          && parts.length === 3
          && method === 'POST'
          && ((root === 'dashboards' && parts[2] === 'restore-import')
            || (root === 'alert-rules' && ['pause', 'mute'].includes(parts[2]!))))
          || (root === 'dashboards'
            && parts.length === 5
            && parts[2] === 'versions'
            && uuid.safeParse(parts[3]).success
            && parts[4] === 'restore'
            && method === 'POST'))
  const account =
    root === 'auth'
    && ((method === 'PUT'
      && ['profile', 'notification-preferences'].includes(parts[1]!)
      && parts.length === 2)
    || (method === 'DELETE' && parts[1] === 'sessions' && parts.length === 2)
    || (method === 'POST' && parts.length === 2 && parts[1] === 'setup')
    || (method === 'POST'
      && parts.length === 3
      && parts[1] === 'mfa'
      && ['confirm', 'disable', 'recovery-codes'].includes(parts[2]!)))

  if (!login && !samlLogin && !providerMutation && !mutation && !account) {
    return
  }

  return {
    area:
      login || samlLogin ? ('authentication' as const) : (resources[root] ?? ('account' as const)),
    action:
      login || samlLogin
        ? ('signIn' as const)
        : method === 'DELETE'
          ? ('delete' as const)
          : method === 'POST' && parts.length === 1
            ? ('create' as const)
            : ('update' as const),
    route: '/api/' + parts.map(part => (uuid.safeParse(part).success ? ':id' : part)).join('/'),
    resourceId: parts.find(part => uuid.safeParse(part).success) ?? null,
    method: method as ActivityEntry['method']
  }
}
