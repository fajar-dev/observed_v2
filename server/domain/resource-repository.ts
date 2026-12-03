import type { Resource, ResourceValues, StoredEntity } from './resources'

export interface ResourceStore<Allowed extends Resource = Resource> {
  list<K extends Allowed>(resource: K, ids?: string[]): Promise<StoredEntity<ResourceValues[K]>[]>
  find<K extends Allowed>(
    resource: K,
    id: string
  ): Promise<StoredEntity<ResourceValues[K]> | undefined>
  get<K extends Allowed>(resource: K, id: string): Promise<StoredEntity<ResourceValues[K]>>
  create<K extends Allowed>(
    resource: K,
    value: ResourceValues[K],
    creatorId?: string
  ): Promise<StoredEntity<ResourceValues[K]>>
  update<K extends Allowed>(
    resource: K,
    id: string,
    patch: Partial<ResourceValues[K]>,
    remove?: string[]
  ): Promise<StoredEntity<ResourceValues[K]>>
  delete(resource: Allowed, id: string): Promise<void>
  isReferenced(
    resource: Extract<Allowed, 'dataSources' | 'smtpAccounts' | 'dashboardFolders'>,
    id: string
  ): Promise<boolean>
}
