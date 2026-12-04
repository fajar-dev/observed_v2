import { sql } from 'drizzle-orm'
import {
  bigint, check, jsonb, timestamp, uuid
} from 'drizzle-orm/pg-core'
import type { AlertNotificationInput } from '#shared/domain/notification'
import { observe } from './namespace'

export const alertNotifications = observe.table(
  'alert_notifications',
  {
    id: uuid().primaryKey(),
    sequence: bigint({ mode: 'bigint' }).generatedAlwaysAsIdentity().unique(),
    alert_rule_id: uuid().notNull(),
    occurred_at: timestamp({
      withTimezone: true,
      mode: 'date'
    }).notNull(),
    payload: jsonb().$type<AlertNotificationInput>().notNull()
  },
  table => [
    check('alert_notifications_payload_check', sql`jsonb_typeof(${table.payload}) = 'object'`)
  ]
)
