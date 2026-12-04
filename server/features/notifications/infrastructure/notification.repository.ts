import {
  and, desc, gt, lte, lt, sql
} from 'drizzle-orm'
import type {
  AlertNotification,
  NotificationSnapshot,
  NotificationPage
} from '#shared/domain/notification'
import type { NotificationRepository } from '../domain/notification.repository'
import type { PostgresDatabase } from '~~/server/platform/database/database'
import { alertNotifications as events } from '~~/server/platform/database/schema'

const notification = (
  row: Pick<typeof events.$inferSelect, 'id' | 'sequence' | 'payload'>
): AlertNotification => ({
  ...row.payload,
  id: row.id,
  sequence: row.sequence.toString()
})
export class PostgresNotificationRepository implements NotificationRepository {
  constructor(private readonly database: PostgresDatabase) {}

  snapshot(): Promise<NotificationSnapshot> {
    return this.database.read(async (db) => {
      const rows = await db
        .select({
          id: events.id,
          sequence: events.sequence,
          payload: events.payload,
          cursor: sql<string>`max(${events.sequence}) over()::text`
        })
        .from(events)
        .orderBy(desc(events.sequence))
        .limit(50)

      return {
        items: rows.map(notification),
        cursor: rows[0]?.cursor ?? '0'
      }
    })
  }

  page(before?: string): Promise<NotificationPage> {
    return this.database.read(async (db) => {
      const rows = await db
        .select()
        .from(events)
        .where(before === undefined ? undefined : lt(events.sequence, BigInt(before)))
        .orderBy(desc(events.sequence))
        .limit(26)
      const items = rows.slice(0, 25).map(notification)

      return {
        items,
        nextBefore: rows.length > 25 ? items.at(-1)!.sequence : null
      }
    })
  }

  after(cursor: string, through: string) {
    return this.database.read(async db =>
      (
        await db
          .select()
          .from(events)
          .where(and(gt(events.sequence, BigInt(cursor)), lte(events.sequence, BigInt(through))))
          .orderBy(events.sequence)
          .limit(100)
      ).map(notification)
    )
  }
}
