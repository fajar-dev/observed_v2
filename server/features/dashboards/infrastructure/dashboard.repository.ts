import { and, desc, eq, notInArray } from 'drizzle-orm'
import { dashboards, dashboardVersions } from '~~/server/platform/database/schema'
import { randomUUID } from 'node:crypto'
import type { PostgresDatabase } from '~~/server/platform/database/database'
import { resourceMappings, decodeResource } from '~~/server/platform/database/resource-mapping'
import { ApplicationError } from '~~/server/domain/application-error'
import type { PostgresResourceStore } from '~~/server/platform/database/repositories/resource-store'
import type { DashboardDefinition } from '#shared/domain/dashboard'
import type { DashboardPersistence } from '../domain/dashboard.repository'

export class PostgresDashboardRepository implements DashboardPersistence {
  constructor(
    private readonly database: PostgresDatabase,
    private readonly store: PostgresResourceStore
  ) {}

  saveDashboard(id: string, value: DashboardDefinition) {
    return this.database.transaction(async (client) => {
      const rows = await client.select().from(dashboards).where(eq(dashboards.id, id)).for('update')

      if (!rows[0]) {
        throw new ApplicationError({
          statusCode: 404,
          statusMessage: 'Dashboard not found'
        })
      }

      const previous = decodeResource<DashboardDefinition>(resourceMappings.dashboards, rows[0])

      if (!value.revision || value.revision !== previous.revision) {
        throw new ApplicationError({
          statusCode: 409,
          statusMessage: 'The dashboard changed. Reload before saving.'
        })
      }

      await this.store.write(
        client,
        'dashboardVersions',
        randomUUID(),
        {
          dashboardId: id,
          snapshot: previous
        },
        true
      )
      const saved = await this.store.write(
        client,
        'dashboards',
        id,
        {
          ...value,
          revision: value.revision + 1
        },
        false
      )
      const retained = client
        .select({ id: dashboardVersions.id })
        .from(dashboardVersions)
        .where(eq(dashboardVersions.dashboard_id, id))
        .orderBy(desc(dashboardVersions.updated_at), desc(dashboardVersions.id))
        .limit(100)
      await client
        .delete(dashboardVersions)
        .where(
          and(eq(dashboardVersions.dashboard_id, id), notInArray(dashboardVersions.id, retained))
        )

      return saved
    })
  }

  async versions(dashboardId: string) {
    const rows = await this.database.read(db =>
      db
        .select()
        .from(dashboardVersions)
        .where(eq(dashboardVersions.dashboard_id, dashboardId))
        .orderBy(desc(dashboardVersions.updated_at), desc(dashboardVersions.id))
        .limit(100)
    )

    return rows.map(row =>
      decodeResource<{
        dashboardId: string
        snapshot: DashboardDefinition
      }>(resourceMappings.dashboardVersions, row)
    )
  }
}
