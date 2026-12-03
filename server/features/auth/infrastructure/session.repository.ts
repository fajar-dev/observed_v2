import type { PostgresDatabase } from '~~/server/platform/database/database'
import type { AuthenticationRepository } from '../domain/authentication.ports'
import type { PasswordSessionGuard } from '../domain/mfa.ports'
import { randomUUID } from 'node:crypto'
import { ApplicationError } from '~~/server/domain/application-error'
import { mapUser } from './user-mapping'
import type { UserRow } from './user-mapping'

export class PostgresSessionRepository implements Pick<
  AuthenticationRepository,
  | 'createSession'
  | 'rotateSession'
  | 'sessionUser'
  | 'revokeSession'
  | 'revokeRefresh'
  | 'listSessions'
> {
  constructor(private readonly database: PostgresDatabase) {}

  async createSession(
    userId: string,
    tokenHash: string,
    userAgent: string,
    guard?: PasswordSessionGuard,
    rememberMe = true
  ) {
    return this.database.transaction(async (client) => {
      const { rows: accounts } = await client.query<UserRow>(
        'SELECT * FROM observe.users WHERE id=$1 FOR UPDATE',
        [userId]
      )
      const account = accounts[0]
      let valid = !!account?.enabled

      if (guard && account) {
        valid =
          valid
          && account.password_hash === guard.passwordHash
          && account.mfa_enabled === guard.mfaEnabled

        if (guard.mfaEnabled) {
          const { rows } = await client.query(
            'SELECT version FROM observe.auth_mfa WHERE user_id=$1',
            [userId]
          )
          valid = valid && rows[0]?.version === guard.mfaVersion
        }
      }

      if (!valid) {
        throw new ApplicationError({
          statusCode: 401,
          statusMessage: 'Your account changed. Sign in again.'
        })
      }

      const sessionId = randomUUID()
      const { rows } = await client.query(
        'INSERT INTO observe.auth_sessions(id,user_id,expires_at,user_agent,remember_me) SELECT $1,id,now()+interval \'30 days\',$3,$4 FROM observe.users WHERE id=$2 AND enabled RETURNING expires_at',
        [sessionId, userId, userAgent.slice(0, 300), rememberMe]
      )

      if (!rows[0]) {
        throw new ApplicationError({
          statusCode: 401,
          statusMessage: 'Account unavailable'
        })
      }

      await client.query(
        'INSERT INTO observe.auth_refresh_tokens(token_hash,session_id) VALUES($1,$2)',
        [tokenHash, sessionId]
      )
      const user = await client.query<UserRow>(
        'UPDATE observe.users SET last_sign_in_at=now() WHERE id=$1 RETURNING *',
        [userId]
      )
      // Opportunistic cleanup keeps session, replay-detection and throttle records bounded.
      await client.query(
        'DELETE FROM observe.auth_sessions WHERE expires_at < now() - interval \'1 day\''
      )
      await client.query('DELETE FROM observe.auth_throttles WHERE resets_at < now()')

      return {
        user: mapUser(user.rows[0]!),
        sessionId,
        rememberMe,
        expiresAt: rows[0].expires_at as Date
      }
    })
  }

  async rotateSession(tokenHash: string, nextHash: string) {
    return this.database.transaction(async (client) => {
      const { rows } = await client.query(
        'SELECT t.consumed_at,s.id,s.user_id,s.expires_at,s.remember_me,s.revoked_at FROM observe.auth_refresh_tokens t JOIN observe.auth_sessions s ON s.id=t.session_id WHERE t.token_hash=$1 FOR UPDATE OF s,t',
        [tokenHash]
      )
      const record = rows[0]

      if (!record || record.revoked_at || record.expires_at <= new Date()) {
        return undefined
      }

      if (record.consumed_at) {
        await client.query('UPDATE observe.auth_sessions SET revoked_at=now() WHERE id=$1', [
          record.id
        ])

        return undefined
      }

      const user = await client.query<UserRow>(
        'SELECT * FROM observe.users WHERE id=$1 AND enabled',
        [record.user_id]
      )

      if (!user.rows[0]) {
        return undefined
      }

      await client.query(
        'UPDATE observe.auth_refresh_tokens SET consumed_at=now() WHERE token_hash=$1',
        [tokenHash]
      )
      await client.query(
        'INSERT INTO observe.auth_refresh_tokens(token_hash,session_id) VALUES($1,$2)',
        [nextHash, record.id]
      )

      return {
        user: mapUser(user.rows[0]),
        sessionId: record.id as string,
        rememberMe: record.remember_me as boolean,
        expiresAt: record.expires_at as Date
      }
    })
  }

  async sessionUser(userId: string, sessionId: string) {
    const { rows } = await this.database.query<UserRow>(
      'SELECT u.* FROM observe.users u JOIN observe.auth_sessions s ON s.user_id=u.id WHERE u.id=$1 AND s.id=$2 AND u.enabled AND s.revoked_at IS NULL AND s.expires_at>now()',
      [userId, sessionId]
    )

    return rows[0] ? mapUser(rows[0]) : undefined
  }

  async revokeSession(userId: string, sessionId?: string) {
    await this.database.query(
      'UPDATE observe.auth_sessions SET revoked_at=now() WHERE user_id=$1 AND ($2::uuid IS NULL OR id=$2)',
      [userId, sessionId ?? null]
    )
  }

  async revokeRefresh(tokenHash: string) {
    await this.database.query(
      'UPDATE observe.auth_sessions SET revoked_at=now() WHERE id IN (SELECT session_id FROM observe.auth_refresh_tokens WHERE token_hash=$1)',
      [tokenHash]
    )
  }

  async listSessions(userId: string, current: string) {
    const { rows } = await this.database.query(
      'SELECT id,created_at,expires_at,user_agent FROM observe.auth_sessions WHERE user_id=$1 AND revoked_at IS NULL AND expires_at>now() ORDER BY created_at DESC',
      [userId]
    )

    return rows.map(row => ({
      id: row.id as string,
      createdAt: row.created_at.toISOString(),
      expiresAt: row.expires_at.toISOString(),
      current: row.id === current,
      userAgent: row.user_agent as string
    }))
  }
}
