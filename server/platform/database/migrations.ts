import { currentSchemaMigration } from './migrations/2026120301-current-schema'

export type SchemaMigration = {
  readonly version: number
  readonly name: string
  readonly sql: string
}

/** Append migrations in increasing order; applied migrations remain immutable. */
export const schemaMigrations: readonly SchemaMigration[] = [currentSchemaMigration]
