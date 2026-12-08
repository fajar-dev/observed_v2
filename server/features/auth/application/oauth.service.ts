import type { AuthProvider } from '#shared/domain/auth'
import type { SecretVault, Clock } from '~~/server/domain/ports'
import { oauthFlowSchema } from '../domain/oauth'
import type { IdentityProviders, OAuthAccounts, OAuthCompletion } from '../domain/oauth'

export class OAuthService {
  constructor(
    private readonly accounts: OAuthAccounts,
    private readonly providers: IdentityProviders,
    private readonly vault: SecretVault,
    private readonly clock: Clock
  ) {}

  enabled() {
    return this.providers.enabled()
  }

  async begin(input: {
    provider: AuthProvider
    callback: string
    ip: string
    linking: boolean
    accessToken?: string
  }) {
    await this.accounts.checkOAuthLimit(input.ip)
    const principal = input.linking
      ? await this.accounts.authenticate(input.accessToken || '')
      : undefined
    const { flow, url } = await this.providers.start(
      input.provider,
      input.callback,
      principal
        ? {
            userId: principal.user.id,
            sessionId: principal.sessionId
          }
        : undefined
    )

    return {
      state: this.vault.encrypt(JSON.stringify(flow)),
      url
    }
  }

  async complete(input: {
    provider: AuthProvider
    callback: string
    url: URL
    state?: string
    userAgent: string
  }): Promise<OAuthCompletion> {
    let linking = false

    try {
      if (!input.state) {
        throw new Error('Missing sign-in state')
      }

      const flow = oauthFlowSchema.parse(JSON.parse(this.vault.decrypt(input.state)))
      linking = !!flow.linkUserId

      if (flow.provider !== input.provider || flow.expiresAt < this.clock.now().getTime()) {
        throw new Error('Sign-in request has expired')
      }

      if (
        flow.linkUserId
        && (!flow.linkSessionId
          || !(await this.accounts.sessionUser(flow.linkUserId, flow.linkSessionId)))
      ) {
        throw new Error('Linking session expired')
      }

      const identity = await this.providers.finish(input.provider, input.url, flow, input.callback)
      const user = await this.accounts.oauthUser(
        input.provider,
        identity.subject,
        identity.email,
        identity.name,
        flow.linkUserId
      )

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
