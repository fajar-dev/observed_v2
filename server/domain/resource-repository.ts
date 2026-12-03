import type { AlertNotificationInput } from '#shared/domain/notification'
import type { DashboardDefinition } from '#shared/domain/dashboard'
import type { Resource, ResourceValues, StoredEntity, DashboardVersion } from './resources'

export interface ResourceStore {
  list<K extends Resource>(resource: K, ids?: string[]): Promise<StoredEntity<ResourceValues[K]>[]>
  find<K extends Resource>(
    resource: K,
    id: string
  ): Promise<StoredEntity<ResourceValues[K]> | undefined>
  get<K extends Resource>(resource: K, id: string): Promise<StoredEntity<ResourceValues[K]>>
  create<K extends Resource>(
    resource: K,
    value: ResourceValues[K],
    creatorId?: string
  ): Promise<StoredEntity<ResourceValues[K]>>
  update<K extends Resource>(
    resource: K,
    id: string,
    patch: Partial<ResourceValues[K]>,
    remove?: string[]
  ): Promise<StoredEntity<ResourceValues[K]>>
  delete(resource: Resource, id: string): Promise<void>
  isReferenced(
    resource: 'dataSources' | 'smtpAccounts' | 'dashboardFolders',
    id: string
  ): Promise<boolean>
}

export interface DashboardPersistence {
  saveDashboard(id: string, value: DashboardDefinition): Promise<StoredEntity<DashboardDefinition>>
  versions(dashboardId: string): Promise<StoredEntity<DashboardVersion>[]>
}

export interface AlertPersistence {
  saveAlertEvaluation(
    id: string,
    patch: Partial<ResourceValues['alertRules']>,
    notification?: AlertNotificationInput
  ): Promise<void>
  dueAlerts(now: Date): Promise<StoredEntity<ResourceValues['alertRules']>[]>
  withLock<T>(id: string, action: () => Promise<T>): Promise<T | undefined>
}

export type ResourceRepository = ResourceStore & DashboardPersistence & AlertPersistence
