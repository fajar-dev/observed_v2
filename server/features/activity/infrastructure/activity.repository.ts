import {
  and, asc, count, desc, eq, gte, ilike, lte, or, sql
} from 'drizzle-orm'
import type { ActivityEntry, ActivityQuery } from '#shared/domain/activity'
import { collectionPage } from '#shared/domain/collection'
import type { ActivityRepository } from '../domain/activity.repository'
import type { PostgresDatabase } from '~~/server/platform/database/database'
import { activityLogs as logs } from '~~/server/platform/database/schema'

export class PostgresActivityRepository implements ActivityRepository {
  constructor(private readonly database: PostgresDatabase) {}

  async append(entry: ActivityEntry) {
    await this.database.read(db =>
      db.insert(logs).values({
        id: entry.id,
        occurred_at: new Date(entry.occurredAt),
        actor_id: entry.actor?.id,
        actor: entry.actor,
        area: entry.area,
        action: entry.action,
        resource_id: entry.resourceId,
        method: entry.method,
        route: entry.route,
        status: entry.status,
        outcome: entry.outcome
      })
    )
  }

  page(query: ActivityQuery) {
    return this.database.transaction(async (db) => {
      await db.execute(sql`set transaction isolation level repeatable read read only`)
      const pattern = '%' + query.q.replace(/[\\%_]/g, '\\$&') + '%'
      const where = and(
        query.area ? eq(logs.area, query.area) : undefined,
        query.outcome ? eq(logs.outcome, query.outcome) : undefined,
        query.actorId ? eq(logs.actor_id, query.actorId) : undefined,
        query.from ? gte(logs.occurred_at, new Date(query.from)) : undefined,
        query.to ? lte(logs.occurred_at, new Date(query.to)) : undefined,
        query.q
          ? or(
              ilike(sql`${logs.actor}->>'name'`, pattern),
              ilike(sql`${logs.actor}->>'email'`, pattern),
              ilike(logs.action, pattern),
              ilike(logs.route, pattern),
              ilike(sql`${logs.resource_id}::text`, pattern)
            )
          : undefined
      )
      const [size] = await db.select({ total: count() }).from(logs).where(where)
      const rows = await db
        .select()
        .from(logs)
        .where(where)
        .orderBy(
          query.order === 'asc' ? asc(logs.occurred_at) : desc(logs.occurred_at),
          desc(logs.id)
        )
        .limit(query.limit)
        .offset((query.page - 1) * query.limit)

      return collectionPage(
        rows.map(row => ({
          id: row.id,
          occurredAt: row.occurred_at.toISOString(),
          actor: row.actor,
          area: row.area,
          action: row.action,
          resourceId: row.resource_id,
          method: row.method,
          route: row.route,
          status: row.status,
          outcome: row.outcome
        })),
        size!.total,
        query
      )
    })
  }
}
