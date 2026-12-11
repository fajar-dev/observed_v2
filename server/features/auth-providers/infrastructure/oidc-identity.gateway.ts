import { identityFetch } from './identity-fetch'
import * as oidc from 'openid-client'
import { z } from 'zod'
import type { FederationGateway } from '../domain/federation.ports'
import type { ProviderConfiguration } from '../domain/auth-provider.ports'
import { providerIssuer } from '../domain/provider-settings'

export class OidcIdentityGateway implements FederationGateway {
  constructor(
    private readonly fetcher: NonNullable<
      oidc.DiscoveryRequestOptions[typeof oidc.customFetch]
    > = identityFetch
  ) {}

  private async configuration(provider: ProviderConfiguration) {
    const s = provider.settings
    const config = await oidc.discovery(
      new URL(providerIssuer(provider.kind, s)),
      s.clientId,
      s.clientSecret,
      s.tokenEndpointAuthMethod === 'client_secret_basic'
        ? oidc.ClientSecretBasic(s.clientSecret!)
        : oidc.ClientSecretPost(s.clientSecret!),
      {
        timeout: 15,
        [oidc.customFetch]: this.fetcher,
        execute: [
          oidc.enableNonRepudiationChecks,
          ...(new URL(providerIssuer(provider.kind, s)).protocol === 'http:'
            ? [oidc.allowInsecureRequests]
            : [])
        ]
      }
    )
    config.timeout = 15

    if (this.fetcher) {
      config[oidc.customFetch] = this.fetcher
    }

    return config
  }

  async start(provider: ProviderConfiguration, callback: string, state: string) {
    const config = await this.configuration(provider)
    const data = {
      verifier: oidc.randomPKCECodeVerifier(),
      nonce: oidc.randomNonce(),
      state
    }
    const url = oidc.buildAuthorizationUrl(config, {
      redirect_uri: callback,
      scope: provider.settings.scope,
      response_type: 'code',
      state,
      nonce: data.nonce,
      code_challenge: await oidc.calculatePKCECodeChallenge(data.verifier),
      code_challenge_method: 'S256'
    })

    return {
      url: url.href,
      data
    }
  }

  async finish(
    provider: ProviderConfiguration,
    callback: string,
    data: Record<string, string>,
    response: { url?: URL }
  ) {
    if (!response.url) {
      throw new Error('Missing provider response')
    }

    const config = await this.configuration(provider)
    const tokens = await oidc.authorizationCodeGrant(
      config,
      response.url,
      {
        pkceCodeVerifier: data.verifier,
        expectedState: data.state,
        expectedNonce: data.nonce,
        idTokenExpected: true
      },
      { redirect_uri: callback }
    )
    const claims = tokens.claims()

    if (!claims) {
      throw new Error('Missing provider identity')
    }

    const settings = provider.settings
    const subject = claims.sub
    const email = z.email().max(254).safeParse(claims[settings.emailClaim])

    if (typeof subject !== 'string' || !subject || subject.length > 1000 || !email.success) {
      throw new Error('The identity provider must supply a stable subject and email')
    }

    if (
      (provider.kind === 'google'
        || (provider.kind !== 'microsoft' && settings.requireVerifiedEmail))
      && claims[settings.emailVerifiedClaim] !== true
    ) {
      throw new Error('The identity provider must supply a verified email')
    }

    if (provider.kind === 'microsoft' && claims.tid !== settings.tenantId) {
      throw new Error('Invalid Microsoft tenant')
    }

    const name = claims[settings.nameClaim]

    return {
      subject,
      email: email.data.toLowerCase(),
      name: typeof name === 'string' && name.trim() ? name.slice(0, 100) : email.data
    }
  }
}
