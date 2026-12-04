import { sql } from 'drizzle-orm'
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid
} from 'drizzle-orm/pg-core'
import { observe } from './namespace'

const instant = (name: string) =>
  timestamp(name, {
    withTimezone: true,
    mode: 'date'
  })
    .notNull()
    .defaultNow()
const metadata = () => ({
  id: uuid().primaryKey(),
  created_at: instant('created_at'),
  updated_at: instant('updated_at')
})
export const dataSources = observe.table(
  'data_sources',
  {
    ...metadata(),
    name: text().notNull(),
    url: text().notNull(),
    query_language: text().$type<'flux' | 'influxql'>().notNull(),
    organization: text().notNull().default(''),
    database_name: text().notNull(),
    username: text().notNull().default(''),
    credential_ciphertext: text()
  },
  table => [
    check('data_sources_query_language_check', sql`${table.query_language} in ('flux','influxql')`)
  ]
)
export const smtpAccounts = observe.table(
  'smtp_accounts',
  {
    ...metadata(),
    name: text().notNull(),
    host: text().notNull(),
    port: integer().notNull(),
    security: text().$type<'starttls' | 'tls' | 'none'>().notNull(),
    username: text().notNull().default(''),
    password_ciphertext: text(),
    from_address: text().notNull(),
    from_name: text().notNull().default('Observed')
  },
  table => [
    check('smtp_accounts_port_check', sql`${table.port} between 1 and 65535`),
    check('smtp_accounts_security_check', sql`${table.security} in ('starttls','tls','none')`)
  ]
)
export const dashboardFolders = observe.table(
  'dashboard_folders',
  {
    ...metadata(),
    name: text().notNull().unique()
  },
  table => [uniqueIndex('dashboard_folders_name_normalized').on(sql`lower(${table.name})`)]
)
export const dashboards = observe.table(
  'dashboards',
  {
    ...metadata(),
    name: text().notNull(),
    description: text().notNull().default(''),
    folder_name: text().references(() => dashboardFolders.name, {
      onUpdate: 'cascade',
      onDelete: 'restrict'
    }),
    revision: integer().notNull().default(1),
    definition: jsonb().$type<Record<string, unknown>>().notNull()
  },
  table => [
    check('dashboards_revision_check', sql`${table.revision} > 0`),
    check('dashboards_definition_check', sql`jsonb_typeof(${table.definition}) = 'object'`),
    index('dashboards_updated').on(table.updated_at.desc(), table.id)
  ]
)
export const dashboardVersions = observe.table(
  'dashboard_versions',
  {
    ...metadata(),
    dashboard_id: uuid()
      .notNull()
      .references(() => dashboards.id, { onDelete: 'cascade' }),
    snapshot: jsonb().$type<Record<string, unknown>>().notNull()
  },
  table => [
    check('dashboard_versions_snapshot_check', sql`jsonb_typeof(${table.snapshot}) = 'object'`),
    index('dashboard_versions_lookup').on(table.dashboard_id, table.updated_at.desc())
  ]
)
export const dashboardDataSources = observe.table(
  'dashboard_data_sources',
  {
    dashboard_id: uuid()
      .notNull()
      .references(() => dashboards.id, { onDelete: 'cascade' }),
    data_source_id: uuid()
      .notNull()
      .references(() => dataSources.id, { onDelete: 'restrict' })
  },
  table => [primaryKey({ columns: [table.dashboard_id, table.data_source_id] })]
)
export const alertRules = observe.table(
  'alert_rules',
  {
    ...metadata(),
    name: text().notNull(),
    data_source_id: uuid()
      .notNull()
      .references(() => dataSources.id, { onDelete: 'restrict' }),
    folder_name: text().references(() => dashboardFolders.name, {
      onUpdate: 'cascade',
      onDelete: 'restrict'
    }),
    smtp_account_id: uuid().references(() => smtpAccounts.id, { onDelete: 'restrict' }),
    enabled: boolean().notNull(),
    next_evaluation_at: instant('next_evaluation_at'),
    evaluation_interval: integer().notNull(),
    configuration: jsonb().$type<Record<string, unknown>>().notNull(),
    runtime: jsonb().$type<Record<string, unknown>>().notNull().default({})
  },
  table => [
    check(
      'alert_rules_evaluation_interval_check',
      sql`${table.evaluation_interval} between 30 and 86400`
    ),
    check('alert_rules_configuration_check', sql`jsonb_typeof(${table.configuration}) = 'object'`),
    check('alert_rules_runtime_check', sql`jsonb_typeof(${table.runtime}) = 'object'`),
    index('alert_rules_next_evaluation')
      .on(table.next_evaluation_at)
      .where(sql`${table.enabled}`),
    index('alert_rules_smtp_account')
      .on(table.smtp_account_id)
      .where(sql`${table.smtp_account_id} is not null`)
  ]
)
