import { ApplicationError } from '~~/server/domain/application-error'
import type { ApplicationLogger } from '~~/server/domain/logging'
import pg from 'pg'
import type { QueryResultRow } from 'pg'
import { databaseFailure } from './database-error'
import { applicationSchema } from './schema'

export class PostgresDatabase {
  private readonly pool: pg.Pool

  private readonly lockPool: pg.Pool

  private initialization?: Promise<void>

  constructor(
    connectionString: string,
    createPool: (options: pg.PoolConfig) => pg.Pool = options => new pg.Pool(options),
    private readonly logger?: ApplicationLogger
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
    await this.transaction(async (client) => {
      await client.query('SELECT pg_advisory_xact_lock(hashtextextended(\'observe:schema\',0))')
      await client.query(applicationSchema)
    }, false)
  }

  ready() {
    this.initialization ??= this.initializeSchema().catch((error) => {
      this.initialization = undefined

      throw error
    })

    return this.initialization
  }

  async query<T extends QueryResultRow = QueryResultRow>(sql: string, parameters: unknown[] = []) {
    await this.ready()

    try {
      return await this.pool.query<T>(sql, parameters)
    } catch (error) {
      this.reportError(error)

      throw databaseFailure(error)
    }
  }

  async transaction<T>(
    action: (client: pg.PoolClient) => Promise<T>,
    initialize = true
  ): Promise<T> {
    if (initialize) {
      await this.ready()
    }

    const client = await this.connect(this.pool)
    let discard = false

    try {
      await client.query('BEGIN')
      const value = await action(client)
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
      const { rows } = await client.query(
        'SELECT pg_try_advisory_lock(hashtextextended($1,0)) AS locked',
        [key]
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
          const { rows } = await client.query(
            'SELECT pg_advisory_unlock(hashtextextended($1,0)) AS unlocked',
            [key]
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
