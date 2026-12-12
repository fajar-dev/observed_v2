import { and, eq, isNotNull, sql } from 'drizzle-orm'
import type { ResourceLifecycle, RecyclableResource } from '~~/server/domain/resource-lifecycle'
import { ApplicationError } from '~~/server/domain/application-error'
import type { ActivityMutationSink } from '~~/server/features/activity/domain/activity-mutations'
import type { PostgresDatabase } from '../database'
import { resourceMappings, decodeResource } from '../resource-mapping'
import { dashboards, alertRules } from '../schema'

export class PostgresResourceLifecycle implements ResourceLifecycle {
  constructor(
    private readonly database: PostgresDatabase,
    private readonly activity?: ActivityMutationSink
  ) {}

  trash(resource: RecyclableResource, id: string) {
    return this.transition(resource, id, 'trash')
  }

  restore(resource: RecyclableResource, id: string) {
    return this.transition(resource, id, 'restore')
  }

  deletePermanently(resource: RecyclableResource, id: string) {
    return this.transition(resource, id, 'permanent')
  }

  private transition(
    resource: RecyclableResource,
    id: string,
    action: 'trash' | 'restore' | 'permanent'
  ) {
    const table = resource === 'dashboards' ? dashboards : alertRules

    return this.database.transaction(async (db) => {
      const [row] = await db.select().from(table).where(eq(table.id, id)).for('update')

      if (!row) {
        throw new ApplicationError({
          statusCode: 404,
          statusMessage: 'Record not found'
        })
      }

      const deleted = row.deleted_at !== null

      if ((action === 'trash' && deleted) || (action !== 'trash' && !deleted)) {
        throw new ApplicationError({
          statusCode: 409,
          statusMessage: deleted
            ? 'This item is already deleted'
            : 'Move this item to Deleted first'
        })
      }

      const before = {
        ...decodeResource(resourceMappings[resource], row),
        deletedAt: row.deleted_at?.toISOString() ?? null
      }
      let after: Record<string, unknown> | undefined

      if (action === 'permanent') {
        await db.delete(table).where(and(eq(table.id, id), isNotNull(table.deleted_at)))
      } else {
        const deletedAt = action === 'trash' ? new Date() : null

        if (resource === 'dashboards') {
          await db
            .update(dashboards)
            .set({
              deleted_at: deletedAt,
              updated_at: sql`now()`,
              revision: sql`${dashboards.revision} + 1`
            })
            .where(eq(dashboards.id, id))
        } else {
          await db
            .update(alertRules)
            .set({
              deleted_at: deletedAt,
              updated_at: sql`now()`,
              ...(action === 'restore'
                ? {
                    enabled: false,
                    runtime: {},
                    next_evaluation_at: sql`now()`
                  }
                : {})
            })
            .where(eq(alertRules.id, id))
        }

        after = {
          ...before,
          deletedAt: deletedAt?.toISOString() ?? null,
          ...(resource === 'alertRules' && action === 'restore' ? { enabled: false } : {})
        }
      }

      this.activity?.record(
        resource === 'dashboards' ? 'dashboard' : 'alert',
        id,
        before,
        after,
        action === 'trash' ? 'delete' : action === 'restore' ? 'restore' : 'deletePermanently'
      )
    })
  }
}
