import {
  and, isNull, asc, eq, lte, sql
} from 'drizzle-orm'
import { alertRules, alertNotifications } from '~~/server/platform/database/schema'
import { randomUUID } from 'node:crypto'
import type { PostgresDatabase } from '~~/server/platform/database/database'
import { resourceMappings, decodeResource } from '~~/server/platform/database/resource-mapping'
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
      const rows = await client
        .select()
        .from(alertRules)
        .where(and(eq(alertRules.id, id), isNull(alertRules.deleted_at)))
        .for('update')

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
        await client.execute(
          sql`select pg_advisory_xact_lock(hashtextextended('observe:notification-order',0))`
        )
        await client.insert(alertNotifications).values({
          id: randomUUID(),
          alert_rule_id: id,
          occurred_at: new Date(notification.occurredAt),
          payload: notification
        })
      }
    })
  }

  async dueAlerts(now: Date) {
    const rows = await this.database.read(db =>
      db
        .select()
        .from(alertRules)
        .where(
          and(
            isNull(alertRules.deleted_at),
            eq(alertRules.enabled, true),
            lte(alertRules.next_evaluation_at, now)
          )
        )
        .orderBy(asc(alertRules.next_evaluation_at), asc(alertRules.id))
    )

    return rows.map(row =>
      decodeResource<ResourceValues['alertRules']>(resourceMappings.alertRules, row)
    )
  }

  withLock<T>(key: string, action: () => Promise<T>) {
    return this.database.withLock(key, action)
  }
}
