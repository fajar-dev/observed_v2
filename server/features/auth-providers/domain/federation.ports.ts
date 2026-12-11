import type { FederatedAccountInput } from '~~/server/features/auth/domain/federated-account'
import type { AuthUser } from '#shared/domain/auth'
import type { SessionCredentials } from '~~/server/features/auth/domain/authentication.ports'
import type { ProviderConfiguration } from './auth-provider.ports'

export type FederatedIdentity = {
  subject: string
  email: string
  name: string
}
export interface FederationGateway {
  start(
    provider: ProviderConfiguration,
    callback: string,
    state: string
  ): Promise<{
    url: string
    data: Record<string, string>
  }>
  finish(
    provider: ProviderConfiguration,
    callback: string,
    data: Record<string, string>,
    response: {
      url?: URL
      samlResponse?: string
    }
  ): Promise<FederatedIdentity>
}
export interface FederatedAccounts {
  checkFederatedSignInLimit(ip: string): Promise<void>
  authenticate(token: string): Promise<{
    user: AuthUser
    sessionId: string
  }>
  sessionUser(userId: string, sessionId: string): Promise<AuthUser | undefined>
  federatedUser(input: FederatedAccountInput): Promise<AuthUser>
  createSession(userId: string, userAgent: string): Promise<SessionCredentials>
}
export type FederationCompletion =
  | {
    kind: 'signed-in'
    credentials: SessionCredentials
  }
  | {
    kind: 'linked'
    user: AuthUser
  }
  | {
    kind: 'failed'
    linking: boolean
  }
