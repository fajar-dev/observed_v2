import type { MfaChallenge } from '#shared/domain/mfa'
import type { UserRecord } from './authentication.ports'

export type PasswordSessionGuard =
  | {
    passwordHash: string
    mfaEnabled: false
  }
  | {
    passwordHash: string
    mfaEnabled: true
    mfaVersion: string
  }

export type MfaAccount = {
  userId: string
  email: string
  passwordHash: string | null
  enabled: boolean
  version: string
  ciphertext: string | null
  pendingCiphertext: string | null
  pendingExpiresAt: Date | null
  pendingPasswordHash: string | null
  lastStep: number | null
  recoveryHashes: string[]
}
export type MfaMutation<T> = {
  value: T
  revokeOtherSessions?: string
  invalidateChallenges?: boolean
}
export type MfaSignInRecord = {
  rememberMe: boolean
  passwordHash: string
  mfaVersion: string
  expiresAt: Date
}
export interface MfaRepository {
  read(userId: string): Promise<MfaAccount>
  update<T>(userId: string, action: (account: MfaAccount) => MfaMutation<T>): Promise<T>
  createChallenge(
    hash: string,
    userId: string,
    passwordHash: string,
    expiresAt: Date,
    rememberMe?: boolean
  ): Promise<void>
  consumeChallenge<T>(
    hash: string,
    action: (account: MfaAccount, challenge: MfaSignInRecord) => MfaMutation<T>
  ): Promise<T>
}
export interface Authenticator {
  enroll(email: string): Promise<{
    secret: string
    uri: string
    qrCode: string
  }>
  verify(secret: string, code: string, timestamp: number): number | null
}
export interface PasswordSecondFactor {
  beginSignIn(user: UserRecord, rememberMe?: boolean): Promise<MfaChallenge>
  completeSignIn(
    token: string,
    code: string,
    ip: string
  ): Promise<{
    userId: string
    rememberMe: boolean
    guard: PasswordSessionGuard
  }>
}
