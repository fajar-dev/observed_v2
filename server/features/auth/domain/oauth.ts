import { z } from 'zod'
import type { AuthProvider, AuthUser } from '#shared/domain/auth'
import type { SessionCredentials } from './authentication.ports'

export const oauthFlowSchema = z.object({
  provider: z.enum(['google', 'microsoft']),
  verifier: z.string().min(1),
  state: z.string().min(1),
  nonce: z.string().min(1),
  expiresAt: z.number().finite(),
  linkUserId: z.string().optional(),
  linkSessionId: z.string().optional()
})
export type OAuthFlow = z.infer<typeof oauthFlowSchema>
export type OAuthLink = {
  userId: string
  sessionId: string
}
export interface IdentityProviders {
  enabled(): AuthProvider[]
  start(
    provider: AuthProvider,
    callback: string,
    link?: OAuthLink
  ): Promise<{
    flow: OAuthFlow
    url: string
  }>
  finish(
    provider: AuthProvider,
    url: URL,
    flow: OAuthFlow,
    callback: string
  ): Promise<{
    subject: string
    email: string
    name: string
  }>
}
export interface OAuthAccounts {
  checkOAuthLimit(ip: string): Promise<void>
  authenticate(token: string): Promise<{
    user: AuthUser
    sessionId: string
  }>
  sessionUser(userId: string, sessionId: string): Promise<AuthUser | undefined>
  oauthUser(
    provider: AuthProvider,
    subject: string,
    email: string,
    name: string,
    linkUserId?: string
  ): Promise<AuthUser>
  createSession(userId: string, userAgent: string): Promise<SessionCredentials>
}
export type OAuthCompletion =
  | {
    kind: 'signed-in'
    credentials: SessionCredentials
  }
  | {
    kind: 'linked'
    user: import('#shared/domain/auth').AuthUser
  }
  | {
    kind: 'failed'
    linking: boolean
  }
