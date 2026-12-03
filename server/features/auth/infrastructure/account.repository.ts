import type { PostgresDatabase } from '~~/server/platform/database/database'
import type { AuthenticationRepository, UserRecord } from '../domain/authentication.ports'
import type pg from 'pg'
import { randomUUID } from 'node:crypto'
import type { UserInput, NotificationPreferences } from '#shared/domain/auth'
import { ApplicationError } from '~~/server/domain/application-error'
import { mapUser, conflict } from './user-mapping'
import type { UserRow } from './user-mapping'

export class PostgresAccountRepository implements Pick<
  AuthenticationRepository,
  | 'isSetupComplete'
  | 'findUser'
  | 'getUser'
  | 'listUsers'
  | 'saveUser'
  | 'deleteUser'
  | 'updateProfile'
  | 'updateNotificationPreferences'
> {
  constructor(private readonly database: PostgresDatabase) {}

  async isSetupComplete() {
    const { rows } = await this.database.query(
      'SELECT EXISTS(SELECT 1 FROM observe.auth_setup) OR EXISTS(SELECT 1 FROM observe.users) AS found'
    )

    return rows[0]?.found === true
  }

  async findUser(email: string): Promise<UserRecord | undefined> {
    const { rows } = await this.database.query<UserRow>(
      'SELECT * FROM observe.users WHERE email = $1',
      [email]
    )

    return rows[0]
      ? {
          ...mapUser(rows[0]),
          passwordHash: rows[0].password_hash
        }
      : undefined
  }

  async getUser(id: string): Promise<UserRecord | undefined> {
    const { rows } = await this.database.query<UserRow>(
      'SELECT * FROM observe.users WHERE id = $1',
      [id]
    )

    return rows[0]
      ? {
          ...mapUser(rows[0]),
          passwordHash: rows[0].password_hash
        }
      : undefined
  }

  async listUsers() {
    const { rows } = await this.database.query<UserRow>(
      'SELECT * FROM observe.users ORDER BY name, id'
    )

    return rows.map(mapUser)
  }

  async saveUser(
    input: UserInput,
    passwordHash: string | null,
    id?: string,
    actorId?: string,
    first = false
  ) {
    return this.database.transaction(async (client) => {
      await client.query('SELECT pg_advisory_xact_lock(hashtextextended(\'observe:users\', 0))')

      if (first) {
        const { rows } = await client.query(
          'SELECT EXISTS(SELECT 1 FROM observe.auth_setup) OR EXISTS(SELECT 1 FROM observe.users) AS complete'
        )

        if (rows[0].complete) {
          throw conflict('Initial setup is already complete. Sign in with your account.')
        }
      }

      if (id) {
        const { rows } = await client.query<UserRow>(
          'SELECT * FROM observe.users WHERE id = $1 FOR UPDATE',
          [id]
        )
        const previous = rows[0]

        if (!previous) {
          throw new ApplicationError({
            statusCode: 404,
            statusMessage: 'User not found'
          })
        }

        if (id === actorId && (!input.enabled || input.role !== previous.role)) {
          throw conflict('You cannot disable your own account or change your own role')
        }

        await this.protectAdmin(client, previous, input.role === 'admin' && input.enabled)
        const result = await client.query<UserRow>(
          'UPDATE observe.users SET email=$2, name=$3, role=$4, enabled=$5, password_hash=COALESCE($6,password_hash) WHERE id=$1 RETURNING *',
          [id, input.email, input.name, input.role, input.enabled, passwordHash]
        )

        if (
          passwordHash
          || !input.enabled
          || previous.role !== input.role
          || previous.email !== input.email
        ) {
          await client.query(
            'UPDATE observe.auth_sessions SET revoked_at=now() WHERE user_id=$1 AND revoked_at IS NULL',
            [id]
          )
        }

        return mapUser(result.rows[0]!)
      }

      const { rows } = await client.query<UserRow>(
        'INSERT INTO observe.users(id,email,name,role,enabled,password_hash) VALUES($1,$2,$3,$4,$5,$6) RETURNING *',
        [randomUUID(), input.email, input.name, input.role, input.enabled, passwordHash]
      )

      if (first) {
        await client.query('INSERT INTO observe.auth_setup(singleton) VALUES(true)')
      }

      return mapUser(rows[0]!)
    })
  }

  private async protectAdmin(client: pg.PoolClient, user: UserRow, staysAdmin: boolean) {
    if (user.role !== 'admin' || !user.enabled || staysAdmin) {
      return
    }

    const { rows } = await client.query(
      'SELECT count(*)::integer AS count FROM observe.users WHERE role=\'admin\' AND enabled'
    )

    if (rows[0].count <= 1) {
      throw conflict('Keep at least one active administrator')
    }
  }

  async deleteUser(id: string, actorId: string) {
    await this.database.transaction(async (client) => {
      await client.query('SELECT pg_advisory_xact_lock(hashtextextended(\'observe:users\', 0))')

      if (id === actorId) {
        throw conflict('You cannot delete your own account')
      }

      const { rows } = await client.query<UserRow>(
        'SELECT * FROM observe.users WHERE id=$1 FOR UPDATE',
        [id]
      )

      if (!rows[0]) {
        throw new ApplicationError({
          statusCode: 404,
          statusMessage: 'User not found'
        })
      }

      await this.protectAdmin(client, rows[0], false)
      await client.query('DELETE FROM observe.users WHERE id=$1', [id])
    })
  }

  async updateProfile(id: string, name: string, passwordHash?: string, expectedHash?: string) {
    return this.database.transaction(async (client) => {
      const { rows } = await client.query<UserRow>(
        'UPDATE observe.users SET name=$2, password_hash=COALESCE($3,password_hash) WHERE id=$1 AND enabled AND ($4::text IS NULL OR password_hash=$4) RETURNING *',
        [id, name, passwordHash, expectedHash ?? null]
      )

      if (!rows[0]) {
        throw new ApplicationError({
          statusCode: 401,
          statusMessage: 'Your account changed. Sign in again.'
        })
      }

      if (passwordHash) {
        await client.query('UPDATE observe.auth_sessions SET revoked_at=now() WHERE user_id=$1', [
          id
        ])
      }

      return mapUser(rows[0]!)
    })
  }

  async updateNotificationPreferences(userId: string, input: NotificationPreferences) {
    const { rows } = await this.database.query<UserRow>(
      'UPDATE observe.users SET realtime_alert_toasts=$2 WHERE id=$1 AND enabled RETURNING *',
      [userId, input.realtimeAlertToasts]
    )

    if (!rows[0]) {
      throw new ApplicationError({
        statusCode: 401,
        statusMessage: 'Account unavailable'
      })
    }

    return mapUser(rows[0])
  }
}
