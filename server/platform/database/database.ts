import { ApplicationError } from '~~/server/domain/application-error'
import type { ApplicationLogger } from '~~/server/domain/logging'
import pg from 'pg'
import { drizzle } from 'drizzle-orm/node-postgres'
import type { NodePgDatabase } from 'drizzle-orm/node-postgres'
import { sql } from 'drizzle-orm'
import * as schema from './schema'
import { databaseFailure } from './database-error'
import { PostgresSchemaMigrator } from './schema-migrator'

export type DatabaseSession = NodePgDatabase<typeof schema>

export class PostgresDatabase {
  private readonly pool: pg.Pool

  private readonly lockPool: pg.Pool

  private initialization?: Promise<void>

  private readonly orm: DatabaseSession

  constructor(
    connectionString: string,
    createPool: (options: pg.PoolConfig) => pg.Pool = options => new pg.Pool(options),
    private readonly logger?: ApplicationLogger,
    private readonly migrator = new PostgresSchemaMigrator()
  ) {
    this.pool = createPool({
      connectionString,
      connectionTimeoutMillis: 5000,
      max: 12
    })
    this.lockPool = createPool({
      connectionString,
      connectionTimeoutMillis: 5000,
      max: 4
    })

    this.orm = drizzle(this.pool, { schema })

    for (const pool of [this.pool, this.lockPool]) {
      pool.on('error', (error) => {
        this.logger?.write('error', 'database.connection_failed', { error })
        console.error('PostgreSQL connection failed')
      })
    }
  }

  private reportError(error: unknown) {
    if (!(error instanceof ApplicationError)) {
      this.logger?.write('error', 'database.operation_failed', { error })
    }
  }

  private async initializeSchema() {
    await this.transaction(client => this.migrator.apply(client), false)
  }

  ready() {
    this.initialization ??= this.initializeSchema().catch((error) => {
      this.initialization = undefined

      throw error
    })

    return this.initialization
  }

  async read<T>(action: (db: DatabaseSession) => Promise<T>) {
    await this.ready()

    try {
      return await action(this.orm)
    } catch (error) {
      this.reportError(error)

      throw databaseFailure(error)
    }
  }

  async transaction<T>(action: (db: DatabaseSession) => Promise<T>, initialize = true): Promise<T> {
    if (initialize) {
      await this.ready()
    }

    const client = await this.connect(this.pool)
    let discard = false

    try {
      await client.query('BEGIN')
      const value = await action(drizzle(client, { schema }))
      await client.query('COMMIT')

      return value
    } catch (error) {
      try {
        await client.query('ROLLBACK')
      } catch {
        discard = true
      }

      this.reportError(error)

      throw databaseFailure(error)
    } finally {
      client.release(discard)
    }
  }

  async withLock<T>(key: string, action: () => Promise<T>) {
    await this.ready()
    const client = await this.connect(this.lockPool)
    let discard = false
    let locked = false

    try {
      const { rows } = await drizzle(client).execute<{ locked: boolean }>(
        sql`select pg_try_advisory_lock(hashtextextended(${key},0)) as locked`
      )
      locked = rows[0]?.locked === true

      if (!locked) {
        return undefined
      }

      return await action()
    } catch (error) {
      // A failed lock request may have reached PostgreSQL before the connection failed.
      discard = !locked

      this.reportError(error)

      throw databaseFailure(error)
    } finally {
      if (locked) {
        try {
          const { rows } = await drizzle(client).execute<{ unlocked: boolean }>(
            sql`select pg_advisory_unlock(hashtextextended(${key},0)) as unlocked`
          )
          discard = rows[0]?.unlocked !== true
        } catch {
          discard = true
        }
      }

      // Never return a connection with an uncertain session lock to the pool.
      client.release(discard)
    }
  }

  private async connect(pool: pg.Pool) {
    try {
      return await pool.connect()
    } catch (error) {
      this.reportError(error)

      throw databaseFailure(error)
    }
  }

  async close() {
    await Promise.all([this.pool.end(), this.lockPool.end()])
  }
}
