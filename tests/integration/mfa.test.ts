import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import pg from 'pg'
import { TOTP } from 'otpauth'
import { PostgresDatabase } from '~~/server/platform/database/database'
import { PostgresAuthenticationRepository } from '~~/server/features/auth/infrastructure/authentication.repository'
import { PostgresMfaRepository } from '~~/server/features/auth/infrastructure/mfa.repository'
import { TotpAuthenticator } from '~~/server/features/auth/infrastructure/totp-authenticator'
import { ScryptPasswordHasher } from '~~/server/features/auth/infrastructure/scrypt-password-hasher'
import { JwtAccessTokens } from '~~/server/features/auth/infrastructure/jwt-access-tokens'
import { CredentialVault } from '~~/server/platform/security/credential-vault'
import { AuthService } from '~~/server/features/auth/application/auth.service'
import { MfaService } from '~~/server/features/auth/application/mfa.service'

const connection = process.env.TEST_DATABASE_URL

if (!connection || !new URL(connection).pathname.endsWith('_test')) {
  throw new Error('Use an isolated TEST_DATABASE_URL ending in _test')
}

test('MFA is optional, encrypts secrets, gates password sessions, consumes proofs atomically and preserves provider sign-in', async () => {
  const pool = new pg.Pool({ connectionString: connection })
  const database = new PostgresDatabase(connection)
  const accounts = new PostgresAuthenticationRepository(database)
  const passwords = new ScryptPasswordHasher()
  const key = randomBytes(32).toString('base64')
  let now = Date.now()
  const mfa = new MfaService(
    new PostgresMfaRepository(database),
    accounts,
    passwords,
    new CredentialVault(key),
    new TotpAuthenticator(),
    { now: () => new Date(now) }
  )
  const auth = new AuthService(accounts, passwords, new JwtAccessTokens(key), false, undefined, mfa)
  const credentials = {
    email: 'mfa@example.test',
    name: 'MFA analyst',
    password: 'test-only-mfa-password'
  }
  const code = (secret: string) => new TOTP({ secret }).generate({ timestamp: now })
  const challenge = async () => {
    const response = await auth.signIn(
      credentials.email,
      credentials.password,
      'mfa-test',
      'Test browser'
    )
    assert.ok('mfaRequired' in response)
    assert.equal('accessToken' in response, false)
    assert.equal('refreshToken' in response, false)

    return response.challengeToken
  }

  try {
    await pool.query('DROP SCHEMA IF EXISTS observe CASCADE')
    const current = await auth.setup(credentials, 'setup', 'Profile')
    const id = current.user.id
    assert.equal(current.user.mfaEnabled, false)
    const other = await auth.signIn(
      credentials.email,
      credentials.password,
      'other',
      'Other browser'
    )
    assert.ok('accessToken' in other)
    await assert.rejects(mfa.enroll(id, 'incorrect'))
    const enrollment = await mfa.enroll(id, credentials.password)
    assert.equal((await mfa.status(id)).enabled, false)
    const encrypted = (
      await pool.query('SELECT pending_ciphertext FROM observe.auth_mfa WHERE user_id=$1', [id])
    ).rows[0].pending_ciphertext
    assert.notEqual(encrypted, enrollment.secret)
    assert.equal(new CredentialVault(key).decrypt(encrypted), enrollment.secret)
    const recovery = await mfa.confirm(id, current.sessionId, code(enrollment.secret))
    assert.equal(recovery.recoveryCodes.length, 10)
    assert.equal(new Set(recovery.recoveryCodes).size, 10)
    assert.equal((await mfa.status(id)).enabled, true)
    assert.equal((await auth.authenticate(current.accessToken)).user.mfaEnabled, true)
    await assert.rejects(auth.authenticate(other.accessToken))
    const hashes = (
      await pool.query('SELECT recovery_hashes FROM observe.auth_mfa WHERE user_id=$1', [id])
    ).rows[0].recovery_hashes
    assert.ok(hashes.every((value: string) => /^[a-f0-9]{64}$/.test(value)))
    assert.ok(recovery.recoveryCodes.every(value => !hashes.includes(value)))

    const sessionCount = async () =>
      Number(
        (await pool.query('SELECT count(*) AS count FROM observe.auth_sessions')).rows[0].count
      )
    const before = await sessionCount()
    const first = await challenge()
    assert.equal(await sessionCount(), before)
    await assert.rejects(
      auth.completeMfaSignIn(first, code(enrollment.secret), 'mfa-test', 'Replay setup code')
    )
    now += 30000
    const results = await Promise.allSettled([
      auth.completeMfaSignIn(first, code(enrollment.secret), 'mfa-test', 'First'),
      auth.completeMfaSignIn(first, code(enrollment.secret), 'mfa-test', 'Second')
    ])
    assert.equal(results.filter(value => value.status === 'fulfilled').length, 1)
    assert.equal(await sessionCount(), before + 1)
    const another = await challenge()
    await assert.rejects(
      auth.completeMfaSignIn(another, code(enrollment.secret), 'mfa-test', 'Replayed TOTP')
    )
    const recoveryRace = await Promise.allSettled([
      auth.completeMfaSignIn(
        another,
        recovery.recoveryCodes[0]!.toUpperCase(),
        'mfa-test',
        'Recovery'
      ),
      auth.completeMfaSignIn(another, recovery.recoveryCodes[0]!, 'mfa-test', 'Recovery replay')
    ])
    assert.equal(recoveryRace.filter(result => result.status === 'fulfilled').length, 1)
    assert.equal((await mfa.status(id)).recoveryCodesRemaining, 9)
    const reused = await challenge()
    await assert.rejects(
      auth.completeMfaSignIn(reused, recovery.recoveryCodes[0]!, 'mfa-test', 'Reused recovery')
    )
    now += 30000
    const fresh = await mfa.manage(
      id,
      current.sessionId,
      credentials.password,
      code(enrollment.secret),
      'regenerate'
    )
    assert.equal(fresh.recoveryCodes.length, 10)
    await assert.rejects(
      auth.completeMfaSignIn(reused, fresh.recoveryCodes[0]!, 'mfa-test', 'Old challenge')
    )
    const replacement = await challenge()
    await assert.rejects(
      auth.completeMfaSignIn(replacement, recovery.recoveryCodes[1]!, 'mfa-test', 'Replaced code')
    )
    await auth.completeMfaSignIn(replacement, fresh.recoveryCodes[0]!, 'mfa-test', 'New code')
    const account = await accounts.getUser(id)
    await assert.rejects(
      auth.createSession(id, 'Stale password-only result', {
        passwordHash: account!.passwordHash!,
        mfaEnabled: false
      })
    )
    const provider = await auth.createSession(id, 'Trusted provider callback')
    assert.equal((await auth.authenticate(provider.accessToken)).user.mfaEnabled, true)
    const invalidated = await challenge()
    await mfa.manage(
      id,
      current.sessionId,
      credentials.password,
      fresh.recoveryCodes[1]!,
      'disable'
    )
    assert.equal((await mfa.status(id)).enabled, false)
    await assert.rejects(auth.authenticate(provider.accessToken))
    await assert.rejects(
      auth.completeMfaSignIn(invalidated, fresh.recoveryCodes[1]!, 'mfa-test', 'Disabled')
    )
    assert.ok(
      'accessToken'
      in (await auth.signIn(credentials.email, credentials.password, 'normal', 'Normal'))
    )

    const pending = await mfa.enroll(id, credentials.password)
    now += 601000
    await assert.rejects(mfa.confirm(id, current.sessionId, code(pending.secret)))
    const reenabled = await mfa.enroll(id, credentials.password)
    await mfa.confirm(id, current.sessionId, code(reenabled.secret))
    const expired = await challenge()
    now += 301000
    await assert.rejects(
      auth.completeMfaSignIn(expired, code(reenabled.secret), 'mfa-test', 'Expired challenge')
    )
    const reset = await challenge()
    await auth.saveUser(
      {
        ...credentials,
        role: 'admin',
        enabled: true,
        password: 'replacement-test-password'
      },
      id,
      id
    )
    await assert.rejects(
      auth.completeMfaSignIn(reset, code(reenabled.secret), 'mfa-test', 'Password changed')
    )
    const limited = await auth.signIn(
      credentials.email,
      'replacement-test-password',
      'limited',
      'Limited'
    )
    assert.ok('mfaRequired' in limited)

    for (let i = 0; i < 5; i++) {
      await assert.rejects(
        auth.completeMfaSignIn(limited.challengeToken, 'not-valid', 'limited', 'Bad code')
      )
    }

    await assert.rejects(
      auth.completeMfaSignIn(limited.challengeToken, '123456', 'limited', 'Rate limit'),
      (error: unknown) => (error as { statusCode: number }).statusCode === 429
    )
    await accounts.resetThrottle('mfa-login:' + id)

    for (let i = 0; i < 10; i++) {
      await auth.signIn(
        credentials.email,
        'replacement-test-password',
        'limited',
        'Repeated challenge'
      )
    }

    await assert.rejects(
      auth.signIn(credentials.email, 'replacement-test-password', 'limited', 'Challenge limit'),
      (error: unknown) => (error as { statusCode: number }).statusCode === 429
    )
  } finally {
    await database.close()
    await pool.end()
  }
})
