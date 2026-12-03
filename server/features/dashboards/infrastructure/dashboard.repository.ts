import { randomUUID } from 'node:crypto'
import type { PostgresDatabase } from '~~/server/platform/database/database'
import { resourceMappings, decodeResource } from '~~/server/platform/database/resource-mapping'
import type { DatabaseRow } from '~~/server/platform/database/resource-mapping'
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
      const { rows } = await client.query<DatabaseRow>(
        'SELECT * FROM observe.dashboards WHERE id=$1 FOR UPDATE',
        [id]
      )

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
      await client.query(
        'DELETE FROM observe.dashboard_versions WHERE dashboard_id=$1 AND id NOT IN (SELECT id FROM observe.dashboard_versions WHERE dashboard_id=$1 ORDER BY updated_at DESC,id DESC LIMIT 100)',
        [id]
      )

      return saved
    })
  }

  async versions(dashboardId: string) {
    const { rows } = await this.database.query<DatabaseRow>(
      'SELECT * FROM observe.dashboard_versions WHERE dashboard_id=$1 ORDER BY updated_at DESC,id DESC LIMIT 100',
      [dashboardId]
    )

    return rows.map(row =>
      decodeResource<{
        dashboardId: string
        snapshot: DashboardDefinition
      }>(resourceMappings.dashboardVersions, row)
    )
  }
}
