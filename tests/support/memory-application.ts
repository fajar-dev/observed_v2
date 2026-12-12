import type { ResourceLifecycle, RecyclableResource } from '~~/server/domain/resource-lifecycle'
import { selectedAlertHooks } from '#shared/domain/alert-hook'
import type { AlertNotificationInput } from '#shared/domain/notification'
import { randomUUID } from 'node:crypto'
import { ApplicationError } from '~~/server/domain/application-error'
import type { Resource, ResourceValues, StoredEntity } from '~~/server/domain/resources'
import type { ResourceStore } from '~~/server/domain/resource-repository'
import type { DashboardPersistence } from '~~/server/features/dashboards/domain/dashboard.repository'
import type { AlertPersistence } from '~~/server/features/alerts/domain/alert.repository'
import type { DashboardDefinition } from '#shared/domain/dashboard'

export class MemoryStore
implements ResourceStore, DashboardPersistence, AlertPersistence, ResourceLifecycle {
  notifications: AlertNotificationInput[] = []

  private deleted = new Set<string>()

  private records = new Map<string, StoredEntity<unknown>>()

  async list<K extends Resource>(resource: K) {
    return [...this.records]
      .filter(([key]) => key.startsWith(resource + ':') && !this.deleted.has(key))
      .map(([, record]) => record as StoredEntity<ResourceValues[K]>)
  }

  async find<K extends Resource>(resource: K, id: string) {
    if (this.deleted.has(resource + ':' + id)) {
      return undefined
    }

    return this.records.get(resource + ':' + id) as StoredEntity<ResourceValues[K]> | undefined
  }

  async get<K extends Resource>(resource: K, id: string) {
    const record = await this.find(resource, id)

    if (!record) {
      throw new ApplicationError({
        statusCode: 404,
        statusMessage: 'Record not found'
      })
    }

    return record
  }

  async create<K extends Resource>(resource: K, value: ResourceValues[K]) {
    const record = {
      ...value,
      id: randomUUID(),
      updatedAt: new Date().toISOString()
    }
    this.records.set(resource + ':' + record.id, record)

    return record
  }

  async update<K extends Resource>(
    resource: K,
    id: string,
    patch: Partial<ResourceValues[K]>,
    remove: string[] = []
  ) {
    const record = {
      ...(await this.get(resource, id)),
      ...patch
    }

    for (const key of remove) {
      Reflect.deleteProperty(record, key)
    }

    this.records.set(resource + ':' + id, record)

    return record
  }

  async saveAlertEvaluation(
    id: string,
    patch: Partial<ResourceValues['alertRules']>,
    notification?: AlertNotificationInput
  ) {
    await this.update('alertRules', id, patch)

    if (notification) {
      this.notifications.push(notification)
    }
  }

  async delete(resource: Resource, id: string) {
    this.records.delete(resource + ':' + id)
  }

  async trash(resource: RecyclableResource, id: string) {
    await this.get(resource, id)
    this.deleted.add(resource + ':' + id)
  }

  async restore(resource: RecyclableResource, id: string) {
    const key = resource + ':' + id

    if (!this.deleted.has(key)) {
      throw new ApplicationError({
        statusCode: 409,
        statusMessage: 'Move this item to Deleted first'
      })
    }

    this.deleted.delete(key)

    if (resource === 'alertRules') {
      await this.update(resource, id, {
        enabled: false,
        evaluation: undefined,
        evaluationHistory: [],
        notifiedTargets: [],
        notificationFiring: false,
        pendingSince: null
      })
    }
  }

  async deletePermanently(resource: RecyclableResource, id: string) {
    const key = resource + ':' + id

    if (!this.deleted.has(key)) {
      throw new ApplicationError({
        statusCode: 409,
        statusMessage: 'Move this item to Deleted first'
      })
    }

    this.deleted.delete(key)
    this.records.delete(key)
  }

  async saveDashboard(id: string, value: DashboardDefinition) {
    return this.update('dashboards', id, value)
  }

  async isReferenced(resource: 'dataSources' | 'alertHooks' | 'dashboardFolders', id: string) {
    const dashboards = await this.list('dashboards')
    const alerts = await this.list('alertRules')

    if (resource === 'dataSources') {
      return (
        dashboards.some(
          item =>
            item.panels.some(panel => panel.dataSourceId === id)
            || item.variables?.some(variable => variable.dataSourceId === id)
        ) || alerts.some(rule => rule.dataSourceId === id)
      )
    }

    if (resource === 'alertHooks') {
      return alerts.some(rule => selectedAlertHooks(rule.delivery).some(hook => hook.id === id))
    }

    const folder = await this.get('dashboardFolders', id)

    return (
      dashboards.some(item => item.folder === folder.name)
      || alerts.some(item => item.folder === folder.name)
    )
  }

  async dueAlerts() {
    return (await this.list('alertRules')).filter(rule => rule.enabled)
  }

  async versions(id: string) {
    return (await this.list('dashboardVersions')).filter(version => version.dashboardId === id)
  }

  async withLock<T>(_id: string, action: () => Promise<T>) {
    return action()
  }
}
