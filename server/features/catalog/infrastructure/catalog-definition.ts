import {
  eq, isNull, isNotNull, sql, type SQL
} from 'drizzle-orm'
import type { PgTable, SelectedFields } from 'drizzle-orm/pg-core'
import type { CollectionQuery } from '#shared/domain/collection'
import type { Catalog, AlertRuleSummary } from '#shared/domain/catalog'
import type { CatalogScope } from '../domain/catalog.repository'
import {
  dashboards,
  alertRules,
  dataSources,
  alertHooks,
  users,
  dashboardFolders,
  authSessions,
  dashboardVersions
} from '~~/server/platform/database/schema'

export const dashboardFields = {
  id: dashboards.id,
  name: dashboards.name,
  description: dashboards.description,
  folder: sql<string>`coalesce(${dashboards.folder_name}, '')`,
  revision: dashboards.revision,
  deletedAt: dashboards.deleted_at,
  updatedAt: dashboards.updated_at
}
/** Whitelist presentation fields instead of spreading persisted JSON into public responses. */
const jsonProjection = (configuration: SQL, keys: string[]) =>
  sql`jsonb_strip_nulls(jsonb_build_object(${sql.join(
    keys.map(key => sql`${key}::text, ${configuration}->${key}::text`),
    sql`, `
  )}))`
const alertConfiguration = jsonProjection(sql`${alertRules.configuration}`, [
  'condition',
  'noDataFor',
  'summary',
  'severity',
  'pendingFor',
  'muteUntil',
  'delivery',
  'operator',
  'reducer',
  'threshold'
])
const hookConfiguration = jsonProjection(sql`${alertHooks.configuration}`, [
  'host',
  'port',
  'security',
  'username',
  'fromName',
  'fromAddress',
  'recipients',
  'chatIds'
])
const alertState = sql<string>`case when not ${alertRules.enabled} then 'paused' else coalesce(${alertRules.runtime}->'evaluation'->>'state', 'unevaluated') end`

type Definition = {
  table: PgTable
  fields: SelectedFields
  id: SQL
  name: SQL
  updated: SQL
  created: SQL
  text: SQL[]
  conditions: (SQL | undefined)[]
}

export function catalogDefinition(
  catalog: Catalog,
  query: CollectionQuery,
  scope: CatalogScope
): Definition {
  switch (catalog) {
    case 'dashboards':
      return {
        table: dashboards,
        fields: dashboardFields,
        id: sql`${dashboards.id}`,
        name: sql`${dashboards.name}`,
        updated: sql`${dashboards.updated_at}`,
        created: sql`${dashboards.created_at}`,
        text: [sql`${dashboards.name}`, sql`${dashboards.description}`],
        conditions: [
          query.lifecycle === 'deleted'
            ? isNotNull(dashboards.deleted_at)
            : isNull(dashboards.deleted_at),
          query.folder === undefined
            ? undefined
            : query.folder === ''
              ? isNull(dashboards.folder_name)
              : eq(dashboards.folder_name, query.folder)
        ]
      }
    case 'alertRules':
      return {
        table: alertRules,
        fields: {
          id: alertRules.id,
          deletedAt: alertRules.deleted_at,
          updatedAt: alertRules.updated_at,
          name: alertRules.name,
          enabled: alertRules.enabled,
          interval: alertRules.evaluation_interval,
          configuration: alertConfiguration,
          evaluation: sql<AlertRuleSummary['evaluation']>`${alertRules.runtime}->'evaluation'`,
          dataSource: sql<
            AlertRuleSummary['dataSource']
          >`jsonb_build_object('id', ${alertRules.data_source_id}, 'name', (select ${dataSources.name} from ${dataSources} where ${dataSources.id} = ${alertRules.data_source_id}))`,
          folder: sql<string>`coalesce(${alertRules.folder_name}, '')`
        },
        id: sql`${alertRules.id}`,
        name: sql`${alertRules.name}`,
        updated: sql`${alertRules.updated_at}`,
        created: sql`${alertRules.created_at}`,
        text: [sql`${alertRules.name}`, sql`${alertRules.configuration}->>'summary'`],
        conditions: [
          query.lifecycle === 'deleted'
            ? isNotNull(alertRules.deleted_at)
            : isNull(alertRules.deleted_at),
          query.state ? eq(alertState, query.state) : undefined,
          query.enabled ? eq(alertRules.enabled, query.enabled === 'true') : undefined
        ]
      }
    case 'dataSources':
      return {
        table: dataSources,
        fields: {
          id: dataSources.id,
          name: dataSources.name,
          url: dataSources.url,
          queryLanguage: dataSources.query_language,
          organization: dataSources.organization,
          database: dataSources.database_name,
          username: dataSources.username,
          updatedAt: dataSources.updated_at,
          hasSecret: sql<boolean>`${dataSources.credential_ciphertext} is not null`
        },
        id: sql`${dataSources.id}`,
        name: sql`${dataSources.name}`,
        updated: sql`${dataSources.updated_at}`,
        created: sql`${dataSources.created_at}`,
        text: [sql`${dataSources.name}`, sql`${dataSources.url}`],
        conditions: []
      }
    case 'alertHooks':
      return {
        table: alertHooks,
        fields: {
          id: alertHooks.id,
          name: alertHooks.name,
          type: alertHooks.type,
          configuration: hookConfiguration,
          updatedAt: alertHooks.updated_at,
          hasSecret: sql<boolean>`${alertHooks.credential_ciphertext} is not null`
        },
        id: sql`${alertHooks.id}`,
        name: sql`${alertHooks.name}`,
        updated: sql`${alertHooks.updated_at}`,
        created: sql`${alertHooks.created_at}`,
        text: [
          sql`${alertHooks.name}`,
          sql`${alertHooks.type}`,
          sql`${alertHooks.configuration}->>'recipients'`,
          sql`${alertHooks.configuration}->>'chatIds'`
        ],
        conditions: [query.type ? eq(alertHooks.type, query.type) : undefined]
      }
    case 'users':
      return {
        table: users,
        fields: {
          id: users.id,
          name: users.name,
          email: users.email,
          role: users.role,
          enabled: users.enabled,
          realtimeAlertToasts: users.realtime_alert_toasts,
          mfaEnabled: users.mfa_enabled,
          hasPassword: sql<boolean>`${users.password_hash} is not null`,
          createdAt: users.created_at,
          lastSignInAt: users.last_sign_in_at
        },
        id: sql`${users.id}`,
        name: sql`${users.name}`,
        updated: sql`${users.created_at}`,
        created: sql`${users.created_at}`,
        text: [sql`${users.name}`, sql`${users.email}`, sql`${users.role}`],
        conditions: [
          query.role ? eq(users.role, query.role) : undefined,
          query.enabled ? eq(users.enabled, query.enabled === 'true') : undefined
        ]
      }
    case 'folders':
      return {
        table: dashboardFolders,
        fields: {
          id: dashboardFolders.id,
          name: dashboardFolders.name
        },
        id: sql`${dashboardFolders.id}`,
        name: sql`${dashboardFolders.name}`,
        updated: sql`${dashboardFolders.updated_at}`,
        created: sql`${dashboardFolders.created_at}`,
        text: [sql`${dashboardFolders.name}`],
        conditions: []
      }
    case 'sessions':
      return {
        table: authSessions,
        fields: {
          id: authSessions.id,
          userAgent: authSessions.user_agent,
          current: sql<boolean>`${authSessions.id} = ${scope.sessionId}::uuid`,
          createdAt: authSessions.created_at
        },
        id: sql`${authSessions.id}`,
        name: sql`${authSessions.user_agent}`,
        updated: sql`${authSessions.created_at}`,
        created: sql`${authSessions.created_at}`,
        text: [sql`${authSessions.user_agent}`],
        conditions: [eq(authSessions.user_id, scope.userId!), isNull(authSessions.revoked_at)]
      }
    case 'versions':
      return {
        table: dashboardVersions,
        fields: {
          id: dashboardVersions.id,
          updatedAt: dashboardVersions.updated_at,
          name: sql<string>`${dashboardVersions.snapshot}->>'name'`,
          revision: sql<number>`coalesce((${dashboardVersions.snapshot}->>'revision')::int, 1)`
        },
        id: sql`${dashboardVersions.id}`,
        name: sql`${dashboardVersions.snapshot}->>'name'`,
        updated: sql`${dashboardVersions.updated_at}`,
        created: sql`${dashboardVersions.created_at}`,
        text: [sql`${dashboardVersions.snapshot}->>'name'`],
        conditions: [eq(dashboardVersions.dashboard_id, scope.dashboardId!)]
      }
  }
}
