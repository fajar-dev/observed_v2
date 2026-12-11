import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto'
import { z } from 'zod'
import { providerCallbackPath } from '#shared/domain/auth-provider'
import type { AuthProviderService } from './auth-provider.service'
import type { ExpiringAuthStore, ProviderConfiguration } from '../domain/auth-provider.ports'
import type {
  FederationGateway,
  FederatedAccounts,
  FederationCompletion
} from '../domain/federation.ports'
import type { SecretVault, Clock } from '~~/server/domain/ports'

const hash = (value: string) => createHash('sha256').update(value).digest()
const flowSchema = z.object({
  provider: z.string(),
  revision: z.uuid(),
  expiresAt: z.number(),
  browserHash: z.string(),
  callback: z.string(),
  data: z.record(z.string(), z.string()),
  linkUserId: z.string().optional(),
  linkSessionId: z.string().optional()
})
export class FederationService {
  constructor(
    private readonly accounts: FederatedAccounts,
    private readonly providers: AuthProviderService,
    private readonly oidc: FederationGateway,
    private readonly saml: FederationGateway,
    private readonly store: ExpiringAuthStore,
    private readonly vault: SecretVault,
    private readonly clock: Clock
  ) {}

  private callback(provider: ProviderConfiguration) {
    return provider.publicUrl + providerCallbackPath(provider)
  }

  async begin(input: {
    provider: string
    protocol?: 'oidc' | 'saml'
    ip: string
    linking: boolean
    accessToken?: string
  }) {
    await this.accounts.checkFederatedSignInLimit(input.ip)
    const provider = await this.providers.active(input.provider, input.protocol)
    const principal = input.linking
      ? await this.accounts.authenticate(input.accessToken ?? '')
      : undefined
    const id = randomUUID()
    const browserToken = randomBytes(32).toString('base64url')
    const callback = this.callback(provider)
    const { url, data } = await (provider.kind === 'saml' ? this.saml : this.oidc).start(
      provider,
      callback,
      id
    )
    const expiresAt = this.clock.now().getTime() + 600000
    const flow = {
      provider: provider.id,
      revision: provider.revision,
      expiresAt,
      browserHash: hash(browserToken).toString('hex'),
      callback,
      data,
      linkUserId: principal?.user.id,
      linkSessionId: principal?.sessionId
    }

    if (
      !(await this.store.put(
        'flow:' + id,
        this.vault.encrypt(JSON.stringify(flow)),
        new Date(expiresAt)
      ))
    ) {
      throw new Error('Could not begin sign-in')
    }

    return {
      id,
      browserToken,
      url,
      secure: provider.publicUrl.startsWith('https:'),
      saml: provider.kind === 'saml'
    }
  }

  async complete(input: {
    provider: string
    protocol: 'oidc' | 'saml'
    state: string
    browserToken?: string
    query?: string
    samlResponse?: string
    userAgent: string
  }): Promise<FederationCompletion> {
    let linking = false

    try {
      if (!z.uuid().safeParse(input.state).success || !input.browserToken) {
        throw new Error('Missing sign-in state')
      }

      const key = 'flow:' + input.state
      const encrypted = await this.store.get(key)

      if (!encrypted) {
        throw new Error('Missing sign-in state')
      }

      const flow = flowSchema.parse(JSON.parse(this.vault.decrypt(encrypted)))

      if (
        !timingSafeEqual(Buffer.from(flow.browserHash, 'hex'), hash(input.browserToken))
        || flow.provider !== input.provider
        || flow.expiresAt <= this.clock.now().getTime()
      ) {
        throw new Error('Invalid sign-in state')
      }

      linking = !!flow.linkUserId

      if ((await this.store.consume(key)) !== encrypted) {
        throw new Error('Sign-in state already used')
      }

      const provider = await this.providers.active(input.provider, input.protocol)

      if (provider.revision !== flow.revision || this.callback(provider) !== flow.callback) {
        throw new Error('Provider settings changed')
      }

      if (
        flow.linkUserId
        && (!flow.linkSessionId
          || !(await this.accounts.sessionUser(flow.linkUserId, flow.linkSessionId)))
      ) {
        throw new Error('Linking session expired')
      }

      const url = new URL(flow.callback)
      url.search = input.query ?? ''
      const identity = await (provider.kind === 'saml' ? this.saml : this.oidc).finish(
        provider,
        flow.callback,
        flow.data,
        {
          url,
          samlResponse: input.samlResponse
        }
      )

      if (
        flow.linkUserId
        && !(await this.accounts.sessionUser(flow.linkUserId, flow.linkSessionId!))
      ) {
        throw new Error('Linking session expired')
      }

      const user = await this.accounts.federatedUser({
        ...identity,
        provider: provider.id,
        allowSignup: provider.allowSignup,
        identityScope: provider.identityScope,
        providerRevision: provider.revision,
        link: flow.linkUserId
          ? {
              userId: flow.linkUserId,
              sessionId: flow.linkSessionId
            }
          : undefined
      })

      return linking
        ? {
            kind: 'linked',
            user
          }
        : {
            kind: 'signed-in',
            credentials: await this.accounts.createSession(user.id, input.userAgent)
          }
    } catch {
      return {
        kind: 'failed',
        linking
      }
    }
  }
}
