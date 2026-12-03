import type { AuthUser } from '#shared/domain/auth'
import { canAccessModule, canCreateResource } from '#shared/domain/permissions'
import type { ResourceAuthorizer } from '~~/server/features/permissions/domain/resource-authorizer'
import { ApplicationError } from '~~/server/domain/application-error'
import { isAllowed } from './access-policy'

const forbidden = () =>
  new ApplicationError({
    statusCode: 403,
    statusMessage: 'You do not have permission to access this resource'
  })

/** Translate HTTP routes into role capabilities and application resource checks. */
export class HttpPermissionPolicy {
  constructor(private readonly authorizer: ResourceAuthorizer) {}

  assertRoute(user: AuthUser, path: string, method: string) {
    if (!isAllowed(user.role, path, method)) {
      throw new ApplicationError({
        statusCode: 403,
        statusMessage: 'You do not have permission to perform this action'
      })
    }

    if (user.role === 'admin' || path.startsWith('auth/') || path.startsWith('users')) {
      return
    }

    if (path === 'notifications' || path.startsWith('notifications/')) {
      if (!canAccessModule(user, 'notifications')) {
        throw forbidden()
      }

      return
    }

    if (path === 'alert-rules/preview') {
      if (!canCreateResource(user, 'alerts')) {
        throw forbidden()
      }

      return
    }

    const match = /^(dashboards|alert-rules)\/([^/]+)(?:\/(.+))?$/.exec(path)

    if (match) {
      const kind = match[1] === 'dashboards' ? 'dashboards' : 'alerts'
      this.authorizer.assertResource(
        user,
        kind,
        match[2]!,
        method === 'GET' || match[3] === 'diagnostics' ? 'view' : 'edit'
      )

      return
    }

    if (method === 'GET') {
      return
    } // Collection controllers return only authorized records.

    if (path === 'dashboards' || path.startsWith('dashboard-imports/')) {
      if (!canCreateResource(user, 'dashboards')) {
        throw forbidden()
      }
    } else if (path === 'alert-rules') {
      if (!canCreateResource(user, 'alerts')) {
        throw forbidden()
      }
    } else if (path.startsWith('dashboard-folders')) {
      throw forbidden() // Folder administration is restricted to administrators.
    }
  }
}
