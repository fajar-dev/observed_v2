import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto'
import type { MfaChallenge, MfaEnrollment, MfaStatus } from '#shared/domain/mfa'
import type { SecretVault, Clock } from '~~/server/domain/ports'
import type {
  AuthenticationRepository,
  PasswordHasher,
  UserRecord
} from '../domain/authentication.ports'
import type {
  Authenticator,
  MfaAccount,
  MfaRepository,
  PasswordSecondFactor,
  PasswordSessionGuard
} from '../domain/mfa.ports'
import { ApplicationError } from '~~/server/domain/application-error'

const hash = (value: string) => createHash('sha256').update(value).digest('hex')
const invalid = () =>
  new ApplicationError({
    statusCode: 401,
    statusMessage: 'Invalid or already used verification code. Try a new code.'
  })

export class MfaService implements PasswordSecondFactor {
  constructor(
    private readonly repository: MfaRepository,
    private readonly accounts: AuthenticationRepository,
    private readonly passwords: PasswordHasher,
    private readonly vault: SecretVault,
    private readonly authenticator: Authenticator,
    private readonly clock: Clock
  ) {}

  private now() {
    return this.clock.now().getTime()
  }

  private recoveryHash(userId: string, code: string) {
    return hash(userId + ':' + code.replaceAll('-', '').toLowerCase())
  }

  private recoveryCodes(account: MfaAccount) {
    const codes = Array.from({ length: 10 }, () =>
      randomBytes(10).toString('hex').match(/.{5}/g)!.join('-')
    )
    account.recoveryHashes = codes.map(code => this.recoveryHash(account.userId, code))

    return codes
  }

  private clearPending(account: MfaAccount) {
    account.pendingCiphertext = null
    account.pendingExpiresAt = null
    account.pendingPasswordHash = null
  }

  private proof(account: MfaAccount, code: string) {
    if (!account.enabled || !account.ciphertext) {
      throw invalid()
    }

    if (/^\d{6}$/.test(code)) {
      const step = this.authenticator.verify(
        this.vault.decrypt(account.ciphertext),
        code,
        this.now()
      )

      if (step === null || (account.lastStep !== null && step <= account.lastStep)) {
        throw invalid()
      }

      account.lastStep = step

      return
    }

    const expected = Buffer.from(this.recoveryHash(account.userId, code), 'hex')
    const index = account.recoveryHashes.findIndex((value) => {
      const candidate = Buffer.from(value, 'hex')

      return candidate.length === expected.length && timingSafeEqual(candidate, expected)
    })

    if (index < 0) {
      throw invalid()
    }

    account.recoveryHashes.splice(index, 1)
  }

  private async password(userId: string, password: string) {
    await this.accounts.throttle('mfa-management:' + userId, 10)
    const account = await this.accounts.getUser(userId)

    if (
      !account?.enabled
      || !account.passwordHash
      || !(await this.passwords.verify(password, account.passwordHash))
    ) {
      throw new ApplicationError({
        statusCode: 422,
        statusMessage: 'Current password is incorrect.'
      })
    }

    return account.passwordHash
  }

  async status(userId: string): Promise<MfaStatus> {
    const account = await this.repository.read(userId)

    return {
      enabled: account.enabled,
      hasPassword: !!account.passwordHash,
      recoveryCodesRemaining: account.enabled ? account.recoveryHashes.length : 0
    }
  }

  async enroll(userId: string, password: string): Promise<MfaEnrollment> {
    const passwordHash = await this.password(userId, password)
    const current = await this.repository.read(userId)
    const enrollment = await this.authenticator.enroll(current.email)
    const expiresAt = new Date(this.now() + 600000)

    return this.repository.update(userId, (account) => {
      if (account.enabled) {
        throw new ApplicationError({
          statusCode: 409,
          statusMessage: 'MFA is already enabled.'
        })
      }

      if (account.passwordHash !== passwordHash) {
        throw invalid()
      }

      account.pendingCiphertext = this.vault.encrypt(enrollment.secret)
      account.pendingExpiresAt = expiresAt
      account.pendingPasswordHash = passwordHash

      return {
        value: {
          ...enrollment,
          expiresAt: expiresAt.toISOString()
        }
      }
    })
  }

  async confirm(userId: string, sessionId: string, code: string) {
    await this.accounts.throttle('mfa-confirm:' + userId, 10)

    return this.repository.update(userId, (account) => {
      if (
        account.enabled
        || !account.pendingCiphertext
        || !account.pendingExpiresAt
        || account.pendingExpiresAt.getTime() <= this.now()
        || account.pendingPasswordHash !== account.passwordHash
      ) {
        throw new ApplicationError({
          statusCode: 409,
          statusMessage: 'Authenticator setup expired. Start setup again.'
        })
      }

      const step = this.authenticator.verify(
        this.vault.decrypt(account.pendingCiphertext),
        code,
        this.now()
      )

      if (step === null) {
        throw invalid()
      }

      account.enabled = true
      account.ciphertext = account.pendingCiphertext
      account.lastStep = step
      account.version = randomUUID()
      this.clearPending(account)

      return {
        value: { recoveryCodes: this.recoveryCodes(account) },
        revokeOtherSessions: sessionId,
        invalidateChallenges: true
      }
    })
  }

  async manage(
    userId: string,
    sessionId: string,
    password: string,
    code: string,
    action: 'disable' | 'regenerate'
  ) {
    const passwordHash = await this.password(userId, password)

    return this.repository.update(userId, (account) => {
      if (account.passwordHash !== passwordHash) {
        throw invalid()
      }

      this.proof(account, code)
      account.version = randomUUID()
      this.clearPending(account)

      if (action === 'disable') {
        account.enabled = false
        account.ciphertext = null
        account.lastStep = null
        account.recoveryHashes = []
      }

      return {
        value: { recoveryCodes: action === 'regenerate' ? this.recoveryCodes(account) : [] },
        revokeOtherSessions: sessionId,
        invalidateChallenges: true
      }
    })
  }

  async beginSignIn(user: UserRecord, rememberMe = false): Promise<MfaChallenge> {
    await this.accounts.throttle('mfa-login:' + user.id, 10)
    const token = randomBytes(48).toString('base64url')
    await this.repository.createChallenge(
      hash(token),
      user.id,
      user.passwordHash!,
      new Date(this.now() + 300000),
      rememberMe
    )

    return {
      mfaRequired: true,
      challengeToken: token,
      expiresIn: 300
    }
  }

  async completeSignIn(token: string, code: string, ip: string) {
    await this.accounts.throttle('mfa-ip:' + hash(ip), 30)
    await this.accounts.throttle('mfa-challenge:' + hash(token), 5)

    return this.repository.consumeChallenge(hash(token), (account, challenge) => {
      if (
        challenge.expiresAt.getTime() <= this.now()
        || account.passwordHash !== challenge.passwordHash
        || account.version !== challenge.mfaVersion
      ) {
        throw new ApplicationError({
          statusCode: 401,
          statusMessage: 'Verification expired. Sign in again.'
        })
      }

      this.proof(account, code)

      return {
        value: {
          userId: account.userId,
          rememberMe: challenge.rememberMe,
          guard: {
            passwordHash: challenge.passwordHash,
            mfaEnabled: true,
            mfaVersion: account.version
          } satisfies PasswordSessionGuard
        }
      }
    })
  }
}
