import type { PoolClient } from 'pg'
import { schemaMigrations } from './migrations'
import type { SchemaMigration } from './migrations'

/** Apply pending migrations inside the caller's transaction. */
export class PostgresSchemaMigrator {
  constructor(private readonly migrations: readonly SchemaMigration[] = schemaMigrations) {}

  async apply(client: Pick<PoolClient, 'query'>) {
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended(\'observe:schema\',0))')
    await client.query(`CREATE SCHEMA IF NOT EXISTS observe;
      CREATE TABLE IF NOT EXISTS observe.schema_migrations (
        version integer PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      )`)
    const { rows } = await client.query<{ version: number }>(
      'SELECT version FROM observe.schema_migrations ORDER BY version'
    )
    const applied = new Set(rows.map(row => row.version))

    for (const migration of this.migrations) {
      if (applied.has(migration.version)) {
        continue
      }

      await client.query(migration.sql)
      await client.query('INSERT INTO observe.schema_migrations(version) VALUES($1)', [
        migration.version
      ])
    }
  }
}
