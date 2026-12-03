import { randomUUID } from 'node:crypto'
import type { PoolClient } from 'pg'
import { dashboardSourceIds } from '#shared/utils/dashboard-source-mapping'
import type { DashboardDefinition } from '#shared/domain/dashboard'
import type { Resource, ResourceValues } from '~~/server/domain/resources'
import type { ResourceStore } from '~~/server/domain/resource-repository'
import { ApplicationError } from '~~/server/domain/application-error'
import type { PostgresDatabase } from '../database'
import { resourceMappings, decodeResource, encodeResource } from '../resource-mapping'
import type { DatabaseRow } from '../resource-mapping'

export class PostgresResourceStore implements ResourceStore {
  constructor(private readonly database: PostgresDatabase) {}

  async list<K extends Resource>(resource: K, ids?: string[]) {
    if (ids?.length === 0) {
      return []
    }

    const mapping = resourceMappings[resource]
    const { rows } = await this.database.query<DatabaseRow>(
      `SELECT * FROM observe.${mapping.table}${ids ? ' WHERE id=ANY($1::uuid[])' : ''} ORDER BY updated_at DESC,id`,
      ids ? [ids] : undefined
    )

    return rows.map(row => decodeResource<ResourceValues[K]>(mapping, row))
  }

  async find<K extends Resource>(resource: K, id: string) {
    const mapping = resourceMappings[resource]
    const { rows } = await this.database.query<DatabaseRow>(
      `SELECT * FROM observe.${mapping.table} WHERE id=$1`,
      [id]
    )

    return rows[0] ? decodeResource<ResourceValues[K]>(mapping, rows[0]) : undefined
  }

  async get<K extends Resource>(resource: K, id: string) {
    const value = await this.find(resource, id)

    if (!value) {
      throw new ApplicationError({
        statusCode: 404,
        statusMessage: 'Record not found'
      })
    }

    return value
  }

  async write<K extends Resource>(
    client: PoolClient,
    resource: K,
    id: string,
    value: ResourceValues[K],
    create: boolean
  ) {
    const mapping = resourceMappings[resource]
    const record = { ...value } as Record<string, unknown>

    if (typeof record.folder === 'string' && record.folder) {
      await client.query(
        'INSERT INTO observe.dashboard_folders(id,name) VALUES($1,$2) ON CONFLICT DO NOTHING',
        [randomUUID(), record.folder]
      )
      const folder = await client.query(
        'SELECT name FROM observe.dashboard_folders WHERE lower(name)=lower($1)',
        [record.folder]
      )
      record.folder = folder.rows[0].name
    }

    const row: Record<string, unknown> = {
      id,
      ...encodeResource(mapping, record)
    }

    if (resource === 'alertRules') {
      const evaluation = record.evaluation as { time: string } | undefined
      row.next_evaluation_at = evaluation
        ? new Date(Date.parse(evaluation.time) + Number(record.interval) * 1000).toISOString()
        : new Date().toISOString()
    }

    const columns = Object.keys(row).filter(column => column !== 'id')
    const table = `observe.${mapping.table}`
    const sql = create
      ? `INSERT INTO ${table}(id,${columns.join(',')}) SELECT id,${columns.join(',')} FROM jsonb_populate_record(NULL::${table},$1::jsonb) RETURNING *`
      : `UPDATE ${table} SET (${columns.join(',')},updated_at)=(SELECT ${columns.join(',')},now() FROM jsonb_populate_record(NULL::${table},$1::jsonb)) WHERE id=$2 RETURNING *`
    const { rows } = await client.query<DatabaseRow>(
      sql,
      create ? [JSON.stringify(row)] : [JSON.stringify(row), id]
    )

    if (!rows[0]) {
      throw new ApplicationError({
        statusCode: 404,
        statusMessage: 'Record not found'
      })
    }

    await this.references(client, resource, id, record)

    return decodeResource<ResourceValues[K]>(mapping, rows[0])
  }

  private async references(
    client: PoolClient,
    resource: Resource,
    id: string,
    value: Record<string, unknown>
  ) {
    if (resource === 'dashboards') {
      const dashboard = value as DashboardDefinition
      const ids = dashboardSourceIds(dashboard)
      await client.query('DELETE FROM observe.dashboard_data_sources WHERE dashboard_id=$1', [id])
      await client.query(
        'INSERT INTO observe.dashboard_data_sources(dashboard_id,data_source_id) SELECT $1,unnest($2::uuid[])',
        [id, ids]
      )
    }
  }

  create<K extends Resource>(resource: K, value: ResourceValues[K], creatorId?: string) {
    return this.database.transaction(async (client) => {
      const owned = creatorId && (resource === 'dashboards' || resource === 'alertRules')

      if (owned) {
        await client.query('SELECT pg_advisory_xact_lock(hashtextextended(\'observe:users\',0))')
        const { rows } = await client.query(
          'SELECT role FROM observe.users WHERE id=$1 AND enabled',
          [creatorId]
        )

        if (!rows[0] || !['admin', 'editor'].includes(rows[0].role)) {
          throw new ApplicationError({
            statusCode: 403,
            statusMessage: 'Only administrators and editors can create monitoring resources'
          })
        }
      }

      const saved = await this.write(client, resource, randomUUID(), value, true)

      if (owned) {
        await client.query(
          `UPDATE observe.${resourceMappings[resource].table} SET created_by=$2 WHERE id=$1`,
          [saved.id, creatorId]
        )
        const dashboard = resource === 'dashboards'
        const scope = dashboard ? 'dashboard_scope' : 'alert_scope'
        await client.query(
          `INSERT INTO observe.user_access(user_id,${scope}) VALUES($1,'selected') ON CONFLICT(user_id) DO UPDATE SET ${scope}=CASE WHEN observe.user_access.${scope}='none' THEN 'selected' ELSE observe.user_access.${scope} END`,
          [creatorId]
        )
        const table = dashboard ? 'user_dashboard_permissions' : 'user_alert_permissions'
        const column = dashboard ? 'dashboard_id' : 'alert_rule_id'
        await client.query(
          `INSERT INTO observe.${table}(user_id,${column},access) VALUES($1,$2,'edit')`,
          [creatorId, saved.id]
        )

        return {
          ...saved,
          createdBy: creatorId
        }
      }

      return saved
    })
  }

  update<K extends Resource>(
    resource: K,
    id: string,
    patch: Partial<ResourceValues[K]>,
    remove: string[] = []
  ) {
    return this.database.transaction(async (client) => {
      const mapping = resourceMappings[resource]
      const { rows } = await client.query<DatabaseRow>(
        `SELECT * FROM observe.${mapping.table} WHERE id=$1 FOR UPDATE`,
        [id]
      )

      if (!rows[0]) {
        throw new ApplicationError({
          statusCode: 404,
          statusMessage: 'Record not found'
        })
      }

      const value = {
        ...decodeResource<ResourceValues[K]>(mapping, rows[0]),
        ...patch
      }

      for (const field of remove) {
        Reflect.deleteProperty(value, field)
      }

      return this.write(client, resource, id, value, false)
    })
  }

  async delete(resource: Resource, id: string) {
    const result = await this.database.query(
      `DELETE FROM observe.${resourceMappings[resource].table} WHERE id=$1`,
      [id]
    )

    if (!result.rowCount) {
      throw new ApplicationError({
        statusCode: 404,
        statusMessage: 'Record not found'
      })
    }
  }

  async isReferenced(resource: 'dataSources' | 'smtpAccounts' | 'dashboardFolders', id: string) {
    const queries = {
      dataSources:
        'SELECT EXISTS(SELECT 1 FROM observe.dashboard_data_sources WHERE data_source_id=$1) OR EXISTS(SELECT 1 FROM observe.alert_rules WHERE data_source_id=$1) AS found',
      smtpAccounts:
        'SELECT EXISTS(SELECT 1 FROM observe.alert_rules WHERE smtp_account_id=$1) AS found',
      dashboardFolders:
        'SELECT EXISTS(SELECT 1 FROM observe.dashboards WHERE folder_name=(SELECT name FROM observe.dashboard_folders WHERE id=$1)) OR EXISTS(SELECT 1 FROM observe.alert_rules WHERE folder_name=(SELECT name FROM observe.dashboard_folders WHERE id=$1)) AS found'
    }
    const { rows } = await this.database.query(queries[resource], [id])

    return rows[0]?.found === true
  }
}
