import { bigint, serial, text } from 'drizzle-orm/pg-core'
import { observe } from './schema/namespace'

/** Ordered Drizzle hashes identify the schema history used by this build. */
export const migrationJournal = observe.table('drizzle_migrations', {
  id: serial().primaryKey(),
  hash: text().notNull(),
  created_at: bigint({ mode: 'number' })
})
