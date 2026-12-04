import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { readMigrationFiles } from 'drizzle-orm/migrator'

/** Release output carries the same generated SQL and journal as development. */
export function migrationFiles() {
  const entry = process.argv[1] ? dirname(resolve(process.argv[1])) : process.cwd()
  const candidates = [join(entry, 'migrations'), resolve('server/platform/database/migrations')]
  const migrationsFolder = candidates.find(folder => existsSync(join(folder, 'meta/_journal.json')))

  if (!migrationsFolder) {
    throw new Error('Database migration assets are unavailable')
  }

  return readMigrationFiles({ migrationsFolder })
}
