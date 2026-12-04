import { bigint, serial, text } from 'drizzle-orm/pg-core'
import { observe } from './schema/namespace'

/** Drizzle's migration journal is separate from the retained historical version ledger. */
export const migrationJournal = observe.table('drizzle_migrations', {
  id: serial().primaryKey(),
  hash: text().notNull(),
  created_at: bigint({ mode: 'number' })
})
