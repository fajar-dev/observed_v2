import { ApplicationError } from '~~/server/domain/application-error'
import {
  and, asc, count, desc, eq, ilike, isNull, or, sql, type SQL
} from 'drizzle-orm'
import { collectionPage } from '#shared/domain/collection'
import type { CollectionQuery } from '#shared/domain/collection'
import type { Catalog, CatalogItems, OptionCatalog, OptionItems } from '#shared/domain/catalog'
import type { CatalogRepository, CatalogScope } from '../domain/catalog.repository'
import type { PostgresDatabase, DatabaseSession } from '~~/server/platform/database/database'
import {
  dashboards,
  alertRules,
  dataSources,
  alertHooks,
  authSessions,
  dashboardFolders
} from '~~/server/platform/database/schema'

import { catalogDefinition, dashboardFields } from './catalog-definition'

const search = (columns: SQL[], q: string) =>
  q ? or(...columns.map(column => ilike(column, `%${q.replace(/[\\%_]/g, '\\$&')}%`))) : undefined

export class PostgresCatalogRepository implements CatalogRepository {
  constructor(private readonly database: PostgresDatabase) {}

  private async readPage<K extends Catalog>(
    db: DatabaseSession,
    catalog: K,
    query: CollectionQuery,
    scope: CatalogScope = {}
  ) {
    if (
      catalog === 'versions'
      && !(
        await db
          .select({ id: dashboards.id })
          .from(dashboards)
          .where(and(eq(dashboards.id, scope.dashboardId!), isNull(dashboards.deleted_at)))
          .limit(1)
      ).length
    ) {
      throw new ApplicationError({
        statusCode: 404,
        statusMessage: 'Dashboard not found'
      })
    }

    const definition = catalogDefinition(catalog, query, scope)
    const where = and(...definition.conditions, search(definition.text, query.q))
    const [size] = await db.select({ total: count() }).from(definition.table).where(where)
    const sort =
      query.sort === 'name'
        ? definition.name
        : query.sort === 'created'
          ? definition.created
          : definition.updated
    const rows = await db
      .select(definition.fields)
      .from(definition.table)
      .where(where)
      .orderBy(
        ...(catalog === 'sessions'
          ? [desc(sql`${authSessions.id} = ${scope.sessionId}::uuid`)]
          : []),
        query.order === 'asc' ? asc(sort) : desc(sort),
        asc(definition.id)
      )
      .limit(query.limit)
      .offset((query.page - 1) * query.limit)
    const items = rows.map(({ configuration, ...row }) => ({
      ...(configuration as object | undefined),
      ...Object.fromEntries(
        Object.entries(row)
          .filter(([key, value]) => key !== 'evaluation' || value !== null)
          .map(([key, value]) => [key, value instanceof Date ? value.toISOString() : value])
      )
    })) as CatalogItems[K][]

    return collectionPage(items, size!.total, query)
  }

  page<K extends Catalog>(catalog: K, query: CollectionQuery, scope?: CatalogScope) {
    return this.database.transaction(async (db) => {
      await db.execute(sql`set transaction isolation level repeatable read read only`)

      return this.readPage(db, catalog, query, scope)
    })
  }

  options<K extends OptionCatalog>(catalog: K): Promise<OptionItems[K][]> {
    return this.database.read(async (db) => {
      if (catalog === 'dataSources') {
        return (await db
          .select({
            id: dataSources.id,
            name: dataSources.name,
            queryLanguage: dataSources.query_language
          })
          .from(dataSources)
          .orderBy(asc(dataSources.name), asc(dataSources.id))) as OptionItems[K][]
      }

      if (catalog === 'folders') {
        return (await db
          .select({
            id: dashboardFolders.id,
            name: dashboardFolders.name
          })
          .from(dashboardFolders)
          .orderBy(asc(dashboardFolders.name), asc(dashboardFolders.id))) as OptionItems[K][]
      }

      return (await db
        .select({
          id: alertHooks.id,
          name: alertHooks.name,
          type: alertHooks.type,
          recipientCount: sql<number>`jsonb_array_length(coalesce(${alertHooks.configuration}->case when ${alertHooks.type} = 'email' then 'recipients' else 'chatIds' end, '[]'::jsonb))`
        })
        .from(alertHooks)
        .orderBy(asc(alertHooks.name), asc(alertHooks.id))) as OptionItems[K][]
    })
  }

  overview(recentIds: readonly string[] = []) {
    return this.database.transaction(async (db) => {
      await db.execute(sql`set transaction isolation level repeatable read read only`)
      const [totals] = await db
        .select({
          dashboards: sql<number>`(select count(*)::int from ${dashboards} where ${dashboards.deleted_at} is null)`,
          activeRules: sql<number>`(select count(*)::int from ${alertRules} where ${alertRules.deleted_at} is null and ${alertRules.enabled})`,
          firingRules: sql<number>`(select count(*)::int from ${alertRules} where ${alertRules.deleted_at} is null and ${alertRules.enabled} and ${alertRules.runtime}->'evaluation'->>'state' = 'firing')`,
          alertHooks: sql<number>`(select count(*)::int from ${alertHooks})`,
          dataSources: sql<number>`(select count(*)::int from ${dataSources})`
        })
        .from(sql`(values (1)) as singleton(value)`)
      const recent = await db
        .select(dashboardFields)
        .from(dashboards)
        .where(isNull(dashboards.deleted_at))
        .orderBy(
          ...(recentIds.length
            ? [
                sql`case ${sql.join(
                  recentIds.map(
                    (id, index) => sql`when ${dashboards.id} = ${id}::uuid then ${index}::int`
                  ),
                  sql` `
                )} else ${recentIds.length}::int end`
              ]
            : []),
          desc(dashboards.created_at),
          asc(dashboards.id)
        )
        .limit(4)

      return {
        ...totals!,
        recent: recent.map(item => ({
          ...item,
          deletedAt: item.deletedAt?.toISOString() ?? null,
          updatedAt: item.updatedAt.toISOString()
        }))
      }
    })
  }
}
