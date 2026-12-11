import { SAML, ValidateInResponseTo } from '@node-saml/node-saml'
import { z } from 'zod'
import type { FederationGateway } from '../domain/federation.ports'
import type { ProviderConfiguration, ExpiringAuthStore } from '../domain/auth-provider.ports'

const assertionSchema = z.object({
  Assertion: z.object({
    Subject: z.array(
      z.object({
        SubjectConfirmation: z.array(
          z.object({
            $: z.object({ Method: z.string() }),
            SubjectConfirmationData: z.array(
              z.object({
                $: z.object({
                  Recipient: z.string(),
                  InResponseTo: z.string(),
                  NotOnOrAfter: z.string()
                })
              })
            )
          })
        )
      })
    )
  })
})
export class SamlIdentityGateway implements FederationGateway {
  constructor(private readonly store: ExpiringAuthStore) {}

  private saml(provider: ProviderConfiguration, callback: string) {
    const s = provider.settings
    const prefix = `saml:${provider.id}:${provider.revision}:`

    return new SAML({
      callbackUrl: callback,
      issuer: s.spEntityId,
      audience: s.spEntityId,
      idpIssuer: s.idpEntityId,
      entryPoint: s.entryPoint,
      idpCert:
        s.idpCert.match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g)
        ?? s.idpCert,
      ...(s.signRequests
        ? {
            privateKey: s.privateKey,
            publicCert: s.signingCert,
            signatureAlgorithm: 'sha256',
            digestAlgorithm: 'sha256'
          }
        : {}),
      wantAssertionsSigned: true,
      wantAuthnResponseSigned: true,
      validateInResponseTo: ValidateInResponseTo.always,
      rejectReplayedAssertions: true,
      requestIdExpirationPeriodMs: 600000,
      maxAssertionAgeMs: 300000,
      acceptedClockSkewMs: 30000,
      identifierFormat: 'urn:oasis:names:tc:SAML:2.0:nameid-format:persistent',
      cacheProvider: {
        saveAsync: async (key, value) =>
          (await this.store.put(prefix + key, value, new Date(Date.now() + 600000)))
            ? {
                value,
                createdAt: Date.now()
              }
            : null,
        getAsync: key => this.store.get(prefix + key),
        removeAsync: key => (key ? this.store.remove(prefix + key) : Promise.resolve(null)),
        consumeAsync: key => this.store.consume(prefix + key),
        saveIfAbsentAsync: (key, value, expires) =>
          this.store.put(prefix + key, value, new Date(expires))
      }
    })
  }

  async start(provider: ProviderConfiguration, callback: string, state: string) {
    return {
      url: await this.saml(provider, callback).getAuthorizeUrlAsync(state, {}),
      data: {}
    }
  }

  async finish(
    provider: ProviderConfiguration,
    callback: string,
    _data: Record<string, string>,
    response: { samlResponse?: string }
  ) {
    if (!response.samlResponse) {
      throw new Error('Missing SAML response')
    }

    const { profile, loggedOut } = await this.saml(provider, callback).validatePostResponseAsync({
      SAMLResponse: response.samlResponse
    })

    if (
      loggedOut
      || !profile
      || profile.issuer !== provider.settings.idpEntityId
      || !profile.nameID
      || profile.nameID.length > 1000
    ) {
      throw new Error('Invalid SAML identity')
    }

    // Read recipient/request bindings only from the verified assertion, never the raw response wrapper.
    const assertion = assertionSchema.parse(profile.getAssertion?.())
    const valid = assertion.Assertion.Subject.some(subject =>
      subject.SubjectConfirmation.some(
        confirmation =>
          confirmation.$.Method === 'urn:oasis:names:tc:SAML:2.0:cm:bearer'
          && confirmation.SubjectConfirmationData.some(
            item =>
              item.$.Recipient === callback
              && item.$.InResponseTo === profile.inResponseTo
              && Date.parse(item.$.NotOnOrAfter) > Date.now() - 30000
          )
      )
    )

    if (!valid) {
      throw new Error('Invalid SAML recipient or request binding')
    }

    const attributes = profile.attributes as Record<string, unknown> | undefined
    const read = (key: string) =>
      attributes && Object.hasOwn(attributes, key) ? attributes[key] : undefined
    const email = z.email().max(254).parse(read(provider.settings.emailClaim)).toLowerCase()
    const name = read(provider.settings.nameClaim)

    return {
      subject: profile.nameID,
      email,
      name: typeof name === 'string' && name.trim() ? name.slice(0, 100) : email
    }
  }

  metadata(provider: ProviderConfiguration, callback: string) {
    return this.saml(provider, callback).generateServiceProviderMetadata(
      null,
      provider.settings.signRequests ? provider.settings.signingCert : null
    )
  }
}
