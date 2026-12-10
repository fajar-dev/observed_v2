import {
  index, integer, jsonb, text, timestamp, uuid
} from 'drizzle-orm/pg-core'
import type { ActivityEntry } from '#shared/domain/activity'
import { observe } from './namespace'

export const activityLogs = observe.table(
  'activity_logs',
  {
    id: uuid().primaryKey(),
    occurred_at: timestamp({
      withTimezone: true,
      mode: 'date'
    }).notNull(),
    actor_id: uuid(),
    actor: jsonb().$type<ActivityEntry['actor']>(),
    area: text().$type<ActivityEntry['area']>().notNull(),
    action: text().notNull(),
    changes: jsonb().$type<ActivityEntry['changes']>().notNull().default([]),
    resource_id: uuid(),
    method: text().$type<ActivityEntry['method']>().notNull(),
    route: text().notNull(),
    status: integer().notNull(),
    outcome: text().$type<ActivityEntry['outcome']>().notNull()
  },
  table => [
    index('activity_logs_time_idx').on(table.occurred_at, table.id),
    index('activity_logs_actor_time_idx').on(table.actor_id, table.occurred_at),
    index('activity_logs_area_time_idx').on(table.area, table.occurred_at)
  ]
)
