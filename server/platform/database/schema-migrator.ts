import { sql } from 'drizzle-orm'
import type { MigrationMeta } from 'drizzle-orm/migrator'
import { ApplicationError } from '~~/server/domain/application-error'
import type { DatabaseSession } from './database'
import { migrationJournal } from './migration-journal'
import { migrationFiles } from './migration-files'

/** Apply the current Drizzle history atomically; schema conversion is an explicit operator task. */
export class PostgresSchemaMigrator {
  constructor(private readonly migrations: readonly MigrationMeta[] = migrationFiles()) {}

  async apply(db: DatabaseSession) {
    if (
      this.migrations.some(
        migration =>
          !migration.sql.some(statement =>
            statement.replace(/--[^\n]*|\/\*[\s\S]*?\*\//g, '').trim()
          )
      )
    ) {
      throw new ApplicationError({
        statusCode: 503,
        statusMessage: 'Complete empty database migrations before starting the application.'
      })
    }

    await db.execute(sql`select pg_advisory_xact_lock(hashtextextended('observe:schema',0))`)
    await db.execute(sql`create schema if not exists observe`)
    await db.execute(
      sql`create table if not exists observe.drizzle_migrations(id serial primary key, hash text not null, created_at bigint)`
    )
    const applied = await db.select().from(migrationJournal).orderBy(migrationJournal.created_at)
    const valid =
      this.migrations.length > 0
      && applied.length <= this.migrations.length
      && applied.every(
        (row, index) =>
          row.created_at === this.migrations[index]!.folderMillis
          && row.hash === this.migrations[index]!.hash
      )

    if (!valid) {
      throw new ApplicationError({
        statusCode: 503,
        statusMessage:
          'Database migration history does not match this release. Review the database baseline before continuing.'
      })
    }

    for (const migration of this.migrations.slice(applied.length)) {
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
}
