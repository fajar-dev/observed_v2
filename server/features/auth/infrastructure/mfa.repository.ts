import type { ActivityMutationSink } from '~~/server/features/activity/domain/activity-mutations'
import { randomUUID } from 'node:crypto'
import {
  and, eq, isNull, lt, ne, or, sql
} from 'drizzle-orm'
import type { PostgresDatabase, DatabaseSession } from '~~/server/platform/database/database'
import {
  authMfa,
  authMfaChallenges as challenges,
  authSessions,
  users
} from '~~/server/platform/database/schema'
import type { MfaAccount, MfaMutation, MfaRepository, MfaSignInRecord } from '../domain/mfa.ports'
import { ApplicationError } from '~~/server/domain/application-error'

const invalid = () =>
  new ApplicationError({
    statusCode: 401,
    statusMessage: 'Verification expired. Sign in again.'
  })
export class PostgresMfaRepository implements MfaRepository {
  constructor(
    private readonly database: PostgresDatabase,
    private readonly activity?: ActivityMutationSink
  ) {}

  private async account(db: DatabaseSession, userId: string, lock = false): Promise<MfaAccount> {
    const query = db
      .select({
        user: users,
        mfa: authMfa
      })
      .from(users)
      .leftJoin(authMfa, eq(authMfa.user_id, users.id))
      .where(eq(users.id, userId))

    if (lock) {
      await db.select({ id: users.id }).from(users).where(eq(users.id, userId)).for('update')
    }

    const [record] = await query

    if (!record?.user.enabled) {
      throw invalid()
    }

    const { user, mfa } = record

    return {
      userId: user.id,
      email: user.email,
      passwordHash: user.password_hash,
      enabled: user.mfa_enabled,
      version: mfa?.version ?? randomUUID(),
      ciphertext: mfa?.secret_ciphertext ?? null,
      pendingCiphertext: mfa?.pending_ciphertext ?? null,
      pendingExpiresAt: mfa?.pending_expires_at ?? null,
      pendingPasswordHash: mfa?.pending_password_hash ?? null,
      lastStep:
        mfa?.last_totp_step === null || mfa?.last_totp_step === undefined
          ? null
          : Number(mfa.last_totp_step),
      recoveryHashes: mfa?.recovery_hashes ?? []
    }
  }

  read(userId: string) {
    return this.database.transaction(db => this.account(db, userId))
  }

  private async save<T>(db: DatabaseSession, account: MfaAccount, result: MfaMutation<T>) {
    const value = {
      version: account.version,
      secret_ciphertext: account.ciphertext,
      pending_ciphertext: account.pendingCiphertext,
      pending_expires_at: account.pendingExpiresAt,
      pending_password_hash: account.pendingPasswordHash,
      last_totp_step: account.lastStep === null ? null : BigInt(account.lastStep),
      recovery_hashes: account.recoveryHashes
    }
    await db
      .insert(authMfa)
      .values({
        user_id: account.userId,
        ...value
      })
      .onConflictDoUpdate({
        target: authMfa.user_id,
        set: value
      })
    await db.update(users).set({ mfa_enabled: account.enabled }).where(eq(users.id, account.userId))

    if (result.revokeOtherSessions) {
      await db
        .update(authSessions)
        .set({ revoked_at: sql`now()` })
        .where(
          and(
            eq(authSessions.user_id, account.userId),
            ne(authSessions.id, result.revokeOtherSessions),
            isNull(authSessions.revoked_at)
          )
        )
    }

    if (result.invalidateChallenges) {
      await db.delete(challenges).where(eq(challenges.user_id, account.userId))
    }

    return result.value
  }

  update<T>(userId: string, action: (account: MfaAccount) => MfaMutation<T>) {
    return this.database.transaction(async (db) => {
      const account = await this.account(db, userId, true)

      const before = {
        mfaEnabled: account.enabled,
        recoveryCodes: [...account.recoveryHashes]
      }
      const result = action(account)
      const value = await this.save(db, account, result)
      this.activity?.record('account', userId, before, {
        mfaEnabled: account.enabled,
        recoveryCodes: account.recoveryHashes
      })

      return value
    })
  }

  createChallenge(
    hash: string,
    userId: string,
    passwordHash: string,
    expiresAt: Date,
    rememberMe = false
  ) {
    return this.database.transaction(async (db) => {
      const account = await this.account(db, userId, true)

      if (!account.enabled || !account.ciphertext || account.passwordHash !== passwordHash) {
        throw invalid()
      }

      await db
        .delete(challenges)
        .where(or(lt(challenges.expires_at, sql`now()`), eq(challenges.user_id, userId)))
      await db.insert(challenges).values({
        token_hash: hash,
        user_id: userId,
        password_hash: passwordHash,
        mfa_version: account.version,
        expires_at: expiresAt,
        remember_me: rememberMe
      })
    })
  }

  consumeChallenge<T>(
    hash: string,
    action: (account: MfaAccount, challenge: MfaSignInRecord) => MfaMutation<T>
  ) {
    return this.database.transaction(async (db) => {
      const [found] = await db
        .select({ user_id: challenges.user_id })
        .from(challenges)
        .where(eq(challenges.token_hash, hash))

      if (!found) {
        throw invalid()
      }

      const account = await this.account(db, found.user_id, true)
      const [challenge] = await db
        .select()
        .from(challenges)
        .where(eq(challenges.token_hash, hash))
        .for('update')

      if (!challenge) {
        throw invalid()
      }

      const result = action(account, {
        rememberMe: challenge.remember_me,
        passwordHash: challenge.password_hash,
        mfaVersion: challenge.mfa_version,
        expiresAt: challenge.expires_at
      })
      const value = await this.save(db, account, result)
      await db.delete(challenges).where(eq(challenges.token_hash, hash))

      return value
    })
  }
}
