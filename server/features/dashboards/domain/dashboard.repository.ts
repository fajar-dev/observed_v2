import type { DashboardDefinition } from '#shared/domain/dashboard'
import type { StoredEntity } from '~~/server/domain/resources'

export interface DashboardPersistence {
  saveDashboard(id: string, value: DashboardDefinition): Promise<StoredEntity<DashboardDefinition>>
}
