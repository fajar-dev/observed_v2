import { z } from 'zod'

export const authProviderKinds = ['google', 'microsoft', 'oidc', 'saml'] as const
export const authProviderNames = {
  google: 'Google',
  microsoft: 'Microsoft',
  saml: 'SAML',
  oidc: 'OIDC'
} as const
export const authProviderIdSchema = z.enum(authProviderKinds)
const text = z.string().trim().max(4000).default('')
export const authProviderSettingsSchema = z.object({
  clientId: text,
  clientSecret: z.string().max(16000).optional().meta({ writeOnly: true }),
  tokenEndpointAuthMethod: z
    .enum(['client_secret_post', 'client_secret_basic'])
    .default('client_secret_post'),
  tenantId: text,
  issuer: text,
  scope: z.string().trim().max(1000).default('openid profile email'),
  emailClaim: z.string().trim().max(200).default('email'),
  nameClaim: z.string().trim().max(200).default('name'),
  emailVerifiedClaim: z.string().trim().max(200).default('email_verified'),
  requireVerifiedEmail: z.boolean().default(true),
  idpEntityId: text,
  entryPoint: text,
  idpCert: z.string().trim().max(32000).default(''),
  spEntityId: text,
  signRequests: z.boolean().default(false),
  privateKey: z.string().max(32000).optional().meta({ writeOnly: true }),
  signingCert: z.string().trim().max(32000).default('')
})
export const authProviderInputSchema = z.strictObject({
  revision: z.uuid().optional(),
  kind: z.enum(authProviderKinds),
  enabled: z.boolean().default(false),
  allowSignup: z.boolean().default(false),
  settings: authProviderSettingsSchema
})
export const authProviderOptionSchema = z.object({
  id: authProviderIdSchema,
  name: z.enum(['Google', 'Microsoft', 'SAML', 'OIDC']).meta({ readOnly: true }),
  kind: z.enum(authProviderKinds)
})
export type AuthProviderOption = z.infer<typeof authProviderOptionSchema>
export type AuthProviderInput = z.infer<typeof authProviderInputSchema>
export type AuthProviderSettings = z.infer<typeof authProviderSettingsSchema>
export type AuthProviderSummary = AuthProviderOption & {
  enabled: boolean
  allowSignup: boolean
  updatedAt: string
  callbackUrl: string
}
export type AuthProviderDetail = AuthProviderSummary & {
  revision: string
  settings: Omit<AuthProviderSettings, 'clientSecret' | 'privateKey'>
  hasClientSecret: boolean
  hasPrivateKey: boolean
  metadataUrl?: string
}
export function providerCallbackPath(provider: Pick<AuthProviderOption, 'id'>) {
  return `/api/auth/sso/${encodeURIComponent(provider.id)}/callback`
}

export function authProviderInputFromDetail(detail: AuthProviderDetail): AuthProviderInput {
  return {
    revision: detail.revision,
    kind: detail.kind,
    enabled: detail.enabled,
    allowSignup: detail.allowSignup,
    settings: { ...detail.settings }
  }
}
