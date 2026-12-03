import type {
  AlertNotification,
  NotificationSnapshot,
  NotificationPage
} from '#shared/domain/notification'
import type { NotificationRepository } from '../domain/notification.repository'
import type { PostgresDatabase } from '~~/server/platform/database/database'

const item = `n.payload || jsonb_build_object('id', n.id, 'sequence', n.sequence::text)`

export class PostgresNotificationRepository implements NotificationRepository {
  constructor(private readonly database: PostgresDatabase) {}

  async snapshot(): Promise<NotificationSnapshot> {
    const { rows } = await this.database.query<{
      items: AlertNotification[]
      cursor: string
    }>(
      `
      WITH notifications AS (SELECT * FROM observe.alert_notifications)
      SELECT
        (SELECT COALESCE(MAX(sequence),0)::text FROM notifications) AS cursor,
        COALESCE((SELECT jsonb_agg(value ORDER BY sequence DESC) FROM (
          SELECT ${item} AS value, n.sequence FROM notifications n
          ORDER BY n.sequence DESC LIMIT 50
        ) recent),'[]'::jsonb) AS items`
    )

    return {
      items: rows[0]!.items,
      cursor: rows[0]!.cursor
    }
  }

  async page(before?: string): Promise<NotificationPage> {
    const { rows } = await this.database.query<{ value: AlertNotification }>(
      `SELECT ${item} AS value FROM observe.alert_notifications n
       WHERE ($1::bigint IS NULL OR n.sequence<$1::bigint)
       ORDER BY n.sequence DESC LIMIT 26`,
      [before ?? null]
    )
    const items = rows.slice(0, 25).map(row => row.value)

    return {
      items,
      nextBefore: rows.length > 25 ? items.at(-1)!.sequence : null
    }
  }

  async after(cursor: string, through: string) {
    const { rows } = await this.database.query<{ value: AlertNotification }>(
      `
      SELECT ${item} AS value FROM observe.alert_notifications n
      WHERE n.sequence>$1::bigint AND n.sequence<=$2::bigint ORDER BY n.sequence LIMIT 100`,
      [cursor, through]
    )

    return rows.map(row => row.value)
  }
}
