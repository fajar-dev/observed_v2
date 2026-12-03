import { randomUUID } from 'node:crypto'
import type { PostgresDatabase } from '~~/server/platform/database/database'
import { resourceMappings, decodeResource } from '~~/server/platform/database/resource-mapping'
import type { DatabaseRow } from '~~/server/platform/database/resource-mapping'
import { ApplicationError } from '~~/server/domain/application-error'
import type { PostgresResourceStore } from '~~/server/platform/database/repositories/resource-store'
import type { AlertNotificationInput } from '#shared/domain/notification'
import type { ResourceValues } from '~~/server/domain/resources'
import type { AlertPersistence } from '../domain/alert.repository'

export class PostgresAlertRepository implements AlertPersistence {
  constructor(
    private readonly database: PostgresDatabase,
    private readonly store: PostgresResourceStore
  ) {}

  async saveAlertEvaluation(
    id: string,
    patch: Partial<ResourceValues['alertRules']>,
    notification?: AlertNotificationInput
  ) {
    await this.database.transaction(async (client) => {
      const { rows } = await client.query<DatabaseRow>(
        'SELECT * FROM observe.alert_rules WHERE id=$1 FOR UPDATE',
        [id]
      )

      if (!rows[0]) {
        throw new ApplicationError({
          statusCode: 404,
          statusMessage: 'Alert rule not found'
        })
      }

      await this.store.write(
        client,
        'alertRules',
        id,
        {
          ...decodeResource<ResourceValues['alertRules']>(resourceMappings.alertRules, rows[0]),
          ...patch
        },
        false
      )

      if (notification) {
        // Commit order must match sequence order so reconnect cursors cannot skip events.
        await client.query(
          'SELECT pg_advisory_xact_lock(hashtextextended(\'observe:notification-order\',0))'
        )
        await client.query(
          'INSERT INTO observe.alert_notifications(id,alert_rule_id,occurred_at,payload) VALUES($1,$2,$3,$4::jsonb)',
          [randomUUID(), id, notification.occurredAt, JSON.stringify(notification)]
        )
      }
    })
  }

  async dueAlerts(now: Date) {
    const { rows } = await this.database.query<DatabaseRow>(
      'SELECT * FROM observe.alert_rules WHERE enabled AND next_evaluation_at<=$1 ORDER BY next_evaluation_at,id',
      [now]
    )

    return rows.map(row =>
      decodeResource<ResourceValues['alertRules']>(resourceMappings.alertRules, row)
    )
  }

  withLock<T>(key: string, action: () => Promise<T>) {
    return this.database.withLock(key, action)
  }
}
