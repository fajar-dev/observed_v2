import { sql } from 'drizzle-orm'
import { getTableConfig } from 'drizzle-orm/pg-core'
import type { MigrationMeta } from 'drizzle-orm/migrator'
import { ApplicationError } from '~~/server/domain/application-error'
import type { DatabaseSession } from './database'
import { migrationJournal } from './migration-journal'
import { migrationFiles } from './migration-files'
import * as schema from './schema'

const mismatch = () =>
  new ApplicationError({
    statusCode: 503,
    statusMessage:
      'Database schema does not match the Drizzle baseline. Review the migration before continuing.'
  })

/** Run generated Drizzle migrations and journal entries in the caller's locked transaction. */
export class PostgresSchemaMigrator {
  constructor(private readonly migrations: readonly MigrationMeta[] = migrationFiles()) {}

  async apply(db: DatabaseSession) {
    await db.execute(sql`select pg_advisory_xact_lock(hashtextextended('observe:schema',0))`)
    await db.execute(sql`create schema if not exists observe`)
    await db.execute(
      sql`create table if not exists observe.drizzle_migrations(id serial primary key, hash text not null, created_at bigint)`
    )
    const applied = await db.select().from(migrationJournal).orderBy(migrationJournal.created_at)

    for (const row of applied) {
      const migration = this.migrations.find(item => item.folderMillis === row.created_at)

      if (!migration || migration.hash !== row.hash) {
        throw mismatch()
      }
    }

    if (!applied.length) {
      const existing = await db.execute<{ exists: boolean }>(
        sql`select exists(select 1 from information_schema.tables where table_schema='observe' and table_name='users')`
      )

      if (existing.rows[0]?.exists) {
        await this.adopt(db)
        const baseline = this.migrations[0]!
        await db.insert(migrationJournal).values({
          hash: baseline.hash,
          created_at: baseline.folderMillis
        })
        applied.push({
          id: 0,
          hash: baseline.hash,
          created_at: baseline.folderMillis
        })
      }
    }

    const completed = new Set(applied.map(row => row.created_at))

    for (const migration of this.migrations) {
      if (completed.has(migration.folderMillis)) {
        continue
      }

      for (const statement of migration.sql) {
        if (statement.trim()) {
          await db.execute(sql.raw(statement))
        }
      }

      await db.insert(migrationJournal).values({
        hash: migration.hash,
        created_at: migration.folderMillis
      })
    }
  }

  private async adopt(db: DatabaseSession) {
    const result = await db.execute<{
      table_name: string
      column_name: string
      type: string
      not_null: boolean
    }>(sql`
      select c.relname as table_name,a.attname as column_name,format_type(a.atttypid,a.atttypmod) as type,a.attnotnull as not_null
      from pg_attribute a join pg_class c on c.oid=a.attrelid join pg_namespace n on n.oid=c.relnamespace
      where n.nspname='observe' and a.attnum>0 and not a.attisdropped`)

    for (const table of Object.values(schema)) {
      const config = getTableConfig(table)

      for (const column of config.columns) {
        const stored = result.rows.find(
          row => row.table_name === config.name && row.column_name === column.name
        )

        if (!stored || stored.type !== column.getSQLType() || stored.not_null !== column.notNull) {
          throw mismatch()
        }
      }
    }

    await this.alignConstraints(db)
    await db.execute(sql`drop table if exists observe.notification_reads; drop table if exists observe.user_dashboard_permissions;
      drop table if exists observe.user_alert_permissions; drop table if exists observe.user_access;
      alter table observe.dashboards drop column if exists created_by; alter table observe.alert_rules drop column if exists created_by;
      update observe.dashboards set definition=definition-'createdBy' where definition?'createdBy';
      update observe.alert_rules set configuration=configuration-'createdBy' where configuration?'createdBy';
      update observe.dashboard_versions set snapshot=snapshot-'createdBy' where snapshot?'createdBy'`)
  }

  private async alignConstraints(db: DatabaseSession) {
    const { rows } = await db.execute<{
      table_name: string
      name: string
      kind: string
      columns: string[]
      foreign_table: string | null
      foreign_columns: string[]
      on_delete: string
      on_update: string
    }>(sql`select t.relname as table_name,c.conname as name,c.contype as kind,
      array(select a.attname::text from unnest(c.conkey) with ordinality k(attnum,ord) join pg_attribute a on a.attrelid=c.conrelid and a.attnum=k.attnum order by k.ord) as columns,
      f.relname as foreign_table,
      array(select a.attname::text from unnest(c.confkey) with ordinality k(attnum,ord) join pg_attribute a on a.attrelid=c.confrelid and a.attnum=k.attnum order by k.ord) as foreign_columns,
      c.confdeltype as on_delete,c.confupdtype as on_update
      from pg_constraint c join pg_class t on t.oid=c.conrelid join pg_namespace n on n.oid=t.relnamespace
      left join pg_class f on f.oid=c.confrelid where n.nspname='observe'`)
    const actions: Record<string, string> = {
      'no action': 'a',
      'restrict': 'r',
      'cascade': 'c',
      'set null': 'n',
      'set default': 'd'
    }

    for (const table of Object.values(schema)) {
      const config = getTableConfig(table)
      const expected = [
        ...config.primaryKeys.map(key => ({
          kind: 'p',
          name: key.getName(),
          columns: key.columns.map(column => column.name)
        })),
        ...config.columns
          .filter(column => column.primary)
          .map(column => ({
            kind: 'p',
            name: config.name + '_pkey',
            columns: [column.name]
          })),
        ...config.uniqueConstraints.map(key => ({
          kind: 'u',
          name: key.getName()!,
          columns: key.columns.map(column => column.name)
        })),
        ...config.columns
          .filter(column => column.isUnique)
          .map(column => ({
            kind: 'u',
            name: column.uniqueName!,
            columns: [column.name]
          }))
      ]

      for (const key of expected) {
        const current = rows.find(
          row =>
            row.table_name === config.name
            && row.kind === key.kind
            && JSON.stringify(row.columns) === JSON.stringify(key.columns)
        )

        if (!current) {
          throw mismatch()
        }

        if (current.name !== key.name) {
          await db.execute(
            sql`alter table ${table} rename constraint ${sql.identifier(current.name)} to ${sql.identifier(key.name)}`
          )
        }
      }

      for (const key of config.foreignKeys) {
        const ref = key.reference()
        const current = rows.find(
          row =>
            row.table_name === config.name
            && row.kind === 'f'
            && JSON.stringify(row.columns)
            === JSON.stringify(ref.columns.map(column => column.name))
            && row.foreign_table === getTableConfig(ref.foreignTable).name
            && JSON.stringify(row.foreign_columns)
            === JSON.stringify(ref.foreignColumns.map(column => column.name))
        )

        if (
          !current
          || current.on_delete !== actions[key.onDelete ?? 'no action']
          || current.on_update !== actions[key.onUpdate ?? 'no action']
        ) {
          throw mismatch()
        }

        if (current.name !== key.getName()) {
          await db.execute(
            sql`alter table ${table} rename constraint ${sql.identifier(current.name)} to ${sql.identifier(key.getName())}`
          )
        }
      }

      for (const check of config.checks) {
        if (
          !rows.some(
            row => row.table_name === config.name && row.kind === 'c' && row.name === check.name
          )
        ) {
          throw mismatch()
        }
      }
    }

    const indexes = await db.execute<{
      table_name: string
      name: string
    }>(
      sql`select tablename as table_name,indexname as name from pg_indexes where schemaname='observe'`
    )

    for (const table of Object.values(schema)) {
      const config = getTableConfig(table)

      for (const index of config.indexes) {
        if (
          !indexes.rows.some(
            row => row.table_name === config.name && row.name === index.config.name
          )
        ) {
          throw mismatch()
        }
      }
    }
  }
}
