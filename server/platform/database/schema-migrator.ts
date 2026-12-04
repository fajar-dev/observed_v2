import { sql } from 'drizzle-orm'
import type { MigrationMeta } from 'drizzle-orm/migrator'
import { ApplicationError } from '~~/server/domain/application-error'
import type { DatabaseSession } from './database'
import { migrationJournal } from './migration-journal'
import { migrationFiles } from './migration-files'
import baseline from './migrations/meta/0000_snapshot.json'

type BaselineTable = {
  name: string
  columns: Record<
    string,
    {
      name: string
      type: string
      notNull: boolean
      primaryKey: boolean
    }
  >
  compositePrimaryKeys: Record<
    string,
    {
      name: string
      columns: string[]
    }
  >
  uniqueConstraints: Record<
    string,
    {
      name: string
      columns: string[]
    }
  >
  foreignKeys: Record<
    string,
    {
      name: string
      tableTo: string
      columnsFrom: string[]
      columnsTo: string[]
      onDelete: string
      onUpdate: string
    }
  >
  checkConstraints: Record<string, { name: string }>
  indexes: Record<string, { name: string }>
}
// Adoption validates the immutable first migration, not the latest application model.
const baselineTables = Object.values(baseline.tables) as BaselineTable[]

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

    for (const config of baselineTables) {
      for (const column of Object.values(config.columns)) {
        const stored = result.rows.find(
          row => row.table_name === config.name && row.column_name === column.name
        )

        if (!stored || stored.type !== column.type || stored.not_null !== column.notNull) {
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

    for (const config of baselineTables) {
      const table = sql`"observe".${sql.identifier(config.name)}`
      const expected = [
        ...Object.values(config.compositePrimaryKeys).map(key => ({
          ...key,
          kind: 'p'
        })),
        ...Object.values(config.columns)
          .filter(column => column.primaryKey)
          .map(column => ({
            kind: 'p',
            name: config.name + '_pkey',
            columns: [column.name]
          })),
        ...Object.values(config.uniqueConstraints).map(key => ({
          ...key,
          kind: 'u'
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

      for (const key of Object.values(config.foreignKeys)) {
        const current = rows.find(
          row =>
            row.table_name === config.name
            && row.kind === 'f'
            && JSON.stringify(row.columns) === JSON.stringify(key.columnsFrom)
            && row.foreign_table === key.tableTo
            && JSON.stringify(row.foreign_columns) === JSON.stringify(key.columnsTo)
        )

        if (
          !current
          || current.on_delete !== actions[key.onDelete ?? 'no action']
          || current.on_update !== actions[key.onUpdate ?? 'no action']
        ) {
          throw mismatch()
        }

        if (current.name !== key.name) {
          await db.execute(
            sql`alter table ${table} rename constraint ${sql.identifier(current.name)} to ${sql.identifier(key.name)}`
          )
        }
      }

      for (const check of Object.values(config.checkConstraints)) {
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

    for (const config of baselineTables) {
      for (const index of Object.values(config.indexes)) {
        if (!indexes.rows.some(row => row.table_name === config.name && row.name === index.name)) {
          throw mismatch()
        }
      }
    }
  }
}
