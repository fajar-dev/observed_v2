import type { AlertNotificationInput } from '#shared/domain/notification'
import type { ResourceValues, StoredEntity } from '~~/server/domain/resources'

export interface AlertPersistence {
  saveAlertEvaluation(
    id: string,
    patch: Partial<ResourceValues['alertRules']>,
    notification?: AlertNotificationInput
  ): Promise<void>
  dueAlerts(now: Date): Promise<StoredEntity<ResourceValues['alertRules']>[]>
  withLock<T>(id: string, action: () => Promise<T>): Promise<T | undefined>
}
