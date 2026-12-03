import type { AuthUser } from '#shared/domain/auth'
import type { AccessLevel, ResourceKind, UserPermissions } from '#shared/domain/permissions'
import {
  canAccessResource,
  canDeleteResource,
  defaultPermissions,
  effectivePermissions
} from '#shared/domain/permissions'
import { ApplicationError } from '~~/server/domain/application-error'
import type { ResourceStore } from '~~/server/domain/resource-repository'
import type { PermissionRepository } from '../domain/permission.repository'

import type { ResourceAuthorizer } from '../domain/resource-authorizer'

const forbidden = () =>
  new ApplicationError({
    statusCode: 403,
    statusMessage: 'You do not have permission to access this resource'
  })

export class PermissionService implements ResourceAuthorizer {
  constructor(
    private readonly permissions: PermissionRepository,
    private readonly records: Pick<ResourceStore<'dashboards' | 'alertRules'>, 'list' | 'get'>
  ) {}

  async forUser(user: AuthUser) {
    return user.role === 'admin'
      ? defaultPermissions(true)
      : (await this.permissions.get(user.id)).permissions
  }

  async get(userId: string) {
    return (await this.permissions.get(userId)).permissions
  }

  async save(userId: string, input: UserPermissions) {
    const dashboards =
      input.dashboards.scope !== 'none' ? input.dashboards.grants.map(grant => grant.id) : []
    const alerts = input.alerts.scope !== 'none' ? input.alerts.grants.map(grant => grant.id) : []
    const [availableDashboards, availableAlerts] = await Promise.all([
      this.records.list('dashboards', dashboards),
      this.records.list('alertRules', alerts)
    ])

    if (
      dashboards.some(id => !availableDashboards.some(item => item.id === id))
      || alerts.some(id => !availableAlerts.some(item => item.id === id))
    ) {
      throw new ApplicationError({
        statusCode: 422,
        statusMessage: 'One or more selected resources no longer exist. Refresh and try again.'
      })
    }

    await this.permissions.save(userId, input)

    return this.get(userId)
  }

  assertResource(user: AuthUser, kind: ResourceKind, id: string, access: AccessLevel = 'view') {
    if (!canAccessResource(user, kind, id, access)) {
      throw forbidden()
    }
  }

  private resourceIds(user: AuthUser, kind: ResourceKind) {
    const permission = effectivePermissions(user)[kind]

    return permission.scope === 'all'
      ? undefined
      : permission.scope === 'selected'
        ? permission.grants.map(grant => grant.id)
        : []
  }

  async dashboards(user: AuthUser) {
    return (await this.records.list('dashboards', this.resourceIds(user, 'dashboards'))).filter(
      item => canAccessResource(user, 'dashboards', item.id)
    )
  }

  async alerts(user: AuthUser) {
    return (await this.records.list('alertRules', this.resourceIds(user, 'alerts'))).filter(item =>
      canAccessResource(user, 'alerts', item.id)
    )
  }

  async assertDelete(user: AuthUser, kind: ResourceKind, id: string) {
    this.assertResource(user, kind, id, 'edit')
    const resource = await this.records.get(kind === 'dashboards' ? 'dashboards' : 'alertRules', id)

    if (!canDeleteResource(user, kind, resource)) {
      throw forbidden()
    }
  }
}
