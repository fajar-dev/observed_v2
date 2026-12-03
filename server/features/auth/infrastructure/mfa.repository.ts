import { randomUUID } from 'node:crypto'
import type pg from 'pg'
import type { PostgresDatabase } from '~~/server/platform/database/database'
import type { MfaAccount, MfaMutation, MfaRepository, MfaSignInRecord } from '../domain/mfa.ports'
import { ApplicationError } from '~~/server/domain/application-error'

type MfaRow = {
  id: string
  email: string
  enabled: boolean
  password_hash: string | null
  mfa_enabled: boolean
  version: string | null
  secret_ciphertext: string | null
  pending_ciphertext: string | null
  pending_expires_at: Date | null
  pending_password_hash: string | null
  last_totp_step: string | null
  recovery_hashes: string[] | null
}

const invalid = () =>
  new ApplicationError({
    statusCode: 401,
    statusMessage: 'Verification expired. Sign in again.'
  })

export class PostgresMfaRepository implements MfaRepository {
  constructor(private readonly database: PostgresDatabase) {}

  private async account(
    client: Pick<pg.PoolClient, 'query'>,
    userId: string,
    lock = false
  ): Promise<MfaAccount> {
    const { rows } = await client.query<MfaRow>(
      `SELECT u.id,u.email,u.enabled,u.password_hash,u.mfa_enabled,m.version,m.secret_ciphertext,
       m.pending_ciphertext,m.pending_expires_at,m.pending_password_hash,m.last_totp_step,m.recovery_hashes
       FROM observe.users u LEFT JOIN observe.auth_mfa m ON m.user_id=u.id WHERE u.id=$1${lock ? ' FOR UPDATE OF u' : ''}`,
      [userId]
    )
    const row = rows[0]

    if (!row?.enabled) {
      throw invalid()
    }

    return {
      userId: row.id,
      email: row.email,
      passwordHash: row.password_hash,
      enabled: row.mfa_enabled,
      version: row.version ?? randomUUID(),
      ciphertext: row.secret_ciphertext ?? null,
      pendingCiphertext: row.pending_ciphertext ?? null,
      pendingExpiresAt: row.pending_expires_at ?? null,
      pendingPasswordHash: row.pending_password_hash ?? null,
      lastStep:
        row.last_totp_step === null || row.last_totp_step === undefined
          ? null
          : Number(row.last_totp_step),
      recoveryHashes: row.recovery_hashes ?? []
    }
  }

  async read(userId: string) {
    return this.database.transaction(client => this.account(client, userId))
  }

  private async save<T>(client: pg.PoolClient, account: MfaAccount, result: MfaMutation<T>) {
    await client.query(
      `INSERT INTO observe.auth_mfa(user_id,version,secret_ciphertext,pending_ciphertext,pending_expires_at,pending_password_hash,last_totp_step,recovery_hashes)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT(user_id) DO UPDATE SET version=$2,secret_ciphertext=$3,pending_ciphertext=$4,pending_expires_at=$5,pending_password_hash=$6,last_totp_step=$7,recovery_hashes=$8`,
      [
        account.userId,
        account.version,
        account.ciphertext,
        account.pendingCiphertext,
        account.pendingExpiresAt,
        account.pendingPasswordHash,
        account.lastStep,
        account.recoveryHashes
      ]
    )
    await client.query('UPDATE observe.users SET mfa_enabled=$2 WHERE id=$1', [
      account.userId,
      account.enabled
    ])

    if (result.revokeOtherSessions) {
      await client.query(
        'UPDATE observe.auth_sessions SET revoked_at=now() WHERE user_id=$1 AND id<>$2 AND revoked_at IS NULL',
        [account.userId, result.revokeOtherSessions]
      )
    }

    if (result.invalidateChallenges) {
      await client.query('DELETE FROM observe.auth_mfa_challenges WHERE user_id=$1', [
        account.userId
      ])
    }

    return result.value
  }

  update<T>(userId: string, action: (account: MfaAccount) => MfaMutation<T>) {
    return this.database.transaction(async (client) => {
      const account = await this.account(client, userId, true)

      return this.save(client, account, action(account))
    })
  }

  createChallenge(
    hash: string,
    userId: string,
    passwordHash: string,
    expiresAt: Date,
    rememberMe = false
  ) {
    return this.database.transaction(async (client) => {
      const account = await this.account(client, userId, true)

      if (!account.enabled || !account.ciphertext || account.passwordHash !== passwordHash) {
        throw invalid()
      }

      await client.query(
        'DELETE FROM observe.auth_mfa_challenges WHERE expires_at<now() OR user_id=$1',
        [userId]
      )
      await client.query(
        'INSERT INTO observe.auth_mfa_challenges(token_hash,user_id,password_hash,mfa_version,expires_at,remember_me) VALUES($1,$2,$3,$4,$5,$6)',
        [hash, userId, passwordHash, account.version, expiresAt, rememberMe]
      )
    })
  }

  consumeChallenge<T>(
    hash: string,
    action: (account: MfaAccount, challenge: MfaSignInRecord) => MfaMutation<T>
  ) {
    return this.database.transaction(async (client) => {
      const found = await client.query<{ user_id: string }>(
        'SELECT user_id FROM observe.auth_mfa_challenges WHERE token_hash=$1',
        [hash]
      )

      if (!found.rows[0]) {
        throw invalid()
      }

      const account = await this.account(client, found.rows[0].user_id, true)
      const { rows } = await client.query<{
        password_hash: string
        remember_me: boolean
        mfa_version: string
        expires_at: Date
      }>('SELECT * FROM observe.auth_mfa_challenges WHERE token_hash=$1 FOR UPDATE', [hash])

      if (!rows[0]) {
        throw invalid()
      }

      const result = action(account, {
        rememberMe: rows[0].remember_me,
        passwordHash: rows[0].password_hash,
        mfaVersion: rows[0].mfa_version,
        expiresAt: rows[0].expires_at
      })
      const value = await this.save(client, account, result)
      await client.query('DELETE FROM observe.auth_mfa_challenges WHERE token_hash=$1', [hash])

      return value
    })
  }
}
