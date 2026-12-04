import { randomUUID } from 'node:crypto'
import {
  and, desc, eq, gt, inArray, isNull, lt, sql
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
  | 'createSession'
  | 'rotateSession'
  | 'sessionUser'
  | 'revokeSession'
  | 'revokeRefresh'
  | 'listSessions'
> {
  constructor(private readonly database: PostgresDatabase) {}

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
      const [session] = await db
        .insert(sessions)
        .values({
          id: sessionId,
          user_id: userId,
          expires_at: sql`now()+interval '30 days'`,
          user_agent: userAgent.slice(0, 300),
          remember_me: rememberMe
        })
        .returning({ expires_at: sessions.expires_at })
      await db.insert(tokens).values({
        token_hash: tokenHash,
        session_id: sessionId
      })
      const [user] = await db
        .update(users)
        .set({ last_sign_in_at: sql`now()` })
        .where(eq(users.id, userId))
        .returning()
      await db.delete(sessions).where(lt(sessions.expires_at, sql`now()-interval '1 day'`))
      await db.delete(authThrottles).where(lt(authThrottles.resets_at, sql`now()`))

      return {
        user: mapUser(user!),
        sessionId,
        rememberMe,
        expiresAt: session!.expires_at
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
          expires_at: sessions.expires_at,
          remember_me: sessions.remember_me,
          revoked_at: sessions.revoked_at
        })
        .from(tokens)
        .innerJoin(sessions, eq(sessions.id, tokens.session_id))
        .where(eq(tokens.token_hash, tokenHash))
        .for('update')

      if (!record || record.revoked_at || record.expires_at <= new Date()) {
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
        rememberMe: record.remember_me,
        expiresAt: record.expires_at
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
            isNull(sessions.revoked_at),
            gt(sessions.expires_at, sql`now()`)
          )
        )

      return record ? mapUser(record.user) : undefined
    })
  }

  async revokeSession(userId: string, sessionId?: string) {
    await this.database.read(db =>
      db
        .update(sessions)
        .set({ revoked_at: sql`now()` })
        .where(
          and(eq(sessions.user_id, userId), sessionId ? eq(sessions.id, sessionId) : undefined)
        )
    )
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

  listSessions(userId: string, current: string) {
    return this.database.read(async db =>
      (
        await db
          .select()
          .from(sessions)
          .where(
            and(
              eq(sessions.user_id, userId),
              isNull(sessions.revoked_at),
              gt(sessions.expires_at, sql`now()`)
            )
          )
          .orderBy(desc(sessions.created_at))
      ).map(row => ({
        id: row.id,
        createdAt: row.created_at.toISOString(),
        expiresAt: row.expires_at.toISOString(),
        current: row.id === current,
        userAgent: row.user_agent
      }))
    )
  }
}
