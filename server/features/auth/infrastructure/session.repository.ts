import type { ActivityMutationSink } from '~~/server/features/activity/domain/activity-mutations'
import { randomUUID } from 'node:crypto'
import {
  and, eq, inArray, isNull, lt, sql
} from 'drizzle-orm'
import type { PostgresDatabase } from '~~/server/platform/database/database'
import {
  authMfa,
  authRefreshTokens as tokens,
  authSessions as sessions,
  authThrottles,
  users
} from '~~/server/platform/database/schema'
import type { AuthenticationRepository } from '../domain/authentication.ports'
import type { PasswordSessionGuard } from '../domain/mfa.ports'
import { ApplicationError } from '~~/server/domain/application-error'
import { mapUser } from './user-mapping'

export class PostgresSessionRepository implements Pick<
  AuthenticationRepository,
  'createSession' | 'rotateSession' | 'sessionUser' | 'revokeSession' | 'revokeRefresh'
> {
  constructor(
    private readonly database: PostgresDatabase,
    private readonly activity?: ActivityMutationSink
  ) {}

  createSession(
    userId: string,
    tokenHash: string,
    userAgent: string,
    guard?: PasswordSessionGuard,
    rememberMe = true
  ) {
    return this.database.transaction(async (db) => {
      const [account] = await db.select().from(users).where(eq(users.id, userId)).for('update')
      let valid = !!account?.enabled

      if (guard && account) {
        valid =
          valid
          && account.password_hash === guard.passwordHash
          && account.mfa_enabled === guard.mfaEnabled

        if (guard.mfaEnabled) {
          const [mfa] = await db
            .select({ version: authMfa.version })
            .from(authMfa)
            .where(eq(authMfa.user_id, userId))
          valid = valid && mfa?.version === guard.mfaVersion
        }
      }

      if (!valid) {
        throw new ApplicationError({
          statusCode: 401,
          statusMessage: 'Your account changed. Sign in again.'
        })
      }

      const sessionId = randomUUID()
      await db.insert(sessions).values({
        id: sessionId,
        user_id: userId,
        user_agent: userAgent.slice(0, 300),
        remember_me: rememberMe
      })
      await db.insert(tokens).values({
        token_hash: tokenHash,
        session_id: sessionId
      })
      const [user] = await db
        .update(users)
        .set({ last_sign_in_at: sql`now()` })
        .where(eq(users.id, userId))
        .returning()
      await db.delete(authThrottles).where(lt(authThrottles.resets_at, sql`now()`))

      return {
        user: mapUser(user!),
        sessionId,
        rememberMe
      }
    })
  }

  rotateSession(tokenHash: string, nextHash: string) {
    return this.database.transaction(async (db) => {
      const [record] = await db
        .select({
          consumed_at: tokens.consumed_at,
          id: sessions.id,
          user_id: sessions.user_id,
          remember_me: sessions.remember_me,
          revoked_at: sessions.revoked_at
        })
        .from(tokens)
        .innerJoin(sessions, eq(sessions.id, tokens.session_id))
        .where(eq(tokens.token_hash, tokenHash))
        .for('update')

      if (!record || record.revoked_at) {
        return undefined
      }

      if (record.consumed_at) {
        await db
          .update(sessions)
          .set({ revoked_at: sql`now()` })
          .where(eq(sessions.id, record.id))

        return undefined
      }

      const [user] = await db
        .select()
        .from(users)
        .where(and(eq(users.id, record.user_id), eq(users.enabled, true)))

      if (!user) {
        return undefined
      }

      await db
        .update(tokens)
        .set({ consumed_at: sql`now()` })
        .where(eq(tokens.token_hash, tokenHash))
      await db.insert(tokens).values({
        token_hash: nextHash,
        session_id: record.id
      })

      return {
        user: mapUser(user),
        sessionId: record.id,
        rememberMe: record.remember_me
      }
    })
  }

  sessionUser(userId: string, sessionId: string) {
    return this.database.read(async (db) => {
      const [record] = await db
        .select({ user: users })
        .from(users)
        .innerJoin(sessions, eq(sessions.user_id, users.id))
        .where(
          and(
            eq(users.id, userId),
            eq(sessions.id, sessionId),
            eq(users.enabled, true),
            isNull(sessions.revoked_at)
          )
        )

      return record ? mapUser(record.user) : undefined
    })
  }

  async revokeSession(userId: string, sessionId?: string) {
    await this.database.transaction(async (db) => {
      const rows = await db
        .update(sessions)
        .set({ revoked_at: sql`now()` })
        .where(
          and(
            eq(sessions.user_id, userId),
            isNull(sessions.revoked_at),
            sessionId ? eq(sessions.id, sessionId) : undefined
          )
        )
        .returning({ id: sessions.id })

      for (const row of rows) {
        this.activity?.record('account', row.id, { revoked: false }, { revoked: true })
      }
    })
  }

  async revokeRefresh(tokenHash: string) {
    await this.database.read(db =>
      db
        .update(sessions)
        .set({ revoked_at: sql`now()` })
        .where(
          inArray(
            sessions.id,
            db
              .select({ id: tokens.session_id })
              .from(tokens)
              .where(eq(tokens.token_hash, tokenHash))
          )
        )
    )
  }
}
