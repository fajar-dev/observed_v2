import { certificates, samlResponse } from '../support/saml-fixture'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { inflateRawSync } from 'node:zlib'
import { randomUUID } from 'node:crypto'
import { SamlIdentityGateway } from '~~/server/features/auth-providers/infrastructure/saml-identity.gateway'
import { authProviderSettingsSchema } from '#shared/domain/auth-provider'
import type { ProviderConfiguration } from '~~/server/features/auth-providers/domain/auth-provider.ports'
import { MemoryAuthStore } from '../support/memory-auth-store'

test('SAML verifies signed responses, audience, recipient, issuer, timestamps, request binding and replay across gateway instances', async () => {
  const credentials = certificates()
  const store = new MemoryAuthStore()
  const gateway = new SamlIdentityGateway(store)
  const provider: ProviderConfiguration = {
    id: 'saml',
    kind: 'saml',
    name: 'Company SAML',
    enabled: true,
    allowSignup: false,
    revision: randomUUID(),
    identityScope: 'test',
    publicUrl: 'https://observed.example.test',
    settings: authProviderSettingsSchema.parse({
      entryPoint: 'https://identity.example.test/sso',
      spEntityId: 'https://observed.example.test/sp',
      idpEntityId: 'https://identity.example.test/entity',
      idpCert: credentials.cert
    })
  }
  const callback = 'https://observed.example.test/api/auth/sso/saml/callback'

  async function start() {
    const result = await gateway.start(provider, callback, randomUUID())
    const request = inflateRawSync(
      Buffer.from(new URL(result.url).searchParams.get('SAMLRequest')!, 'base64')
    ).toString()

    return /\bID="([^"]+)"/.exec(request)![1]!
  }

  const request = await start()
  const assertion = samlResponse(request, callback, credentials)
  const anotherInstance = new SamlIdentityGateway(store)
  assert.deepEqual(
    await anotherInstance.finish(provider, callback, {}, { samlResponse: assertion }),
    {
      subject: 'stable-sensor-engineer',
      email: 'engineer@example.test',
      name: 'Engineer'
    }
  )
  await assert.rejects(gateway.finish(provider, callback, {}, { samlResponse: assertion }))

  for (const patch of [
    { recipient: 'https://other.example.test/callback' },
    { audience: 'wrong-audience' },
    { issuer: 'wrong-issuer' },
    { expired: true }
  ]) {
    const id = await start()
    await assert.rejects(
      gateway.finish(
        provider,
        callback,
        {},
        { samlResponse: samlResponse(id, callback, credentials, patch) }
      )
    )
  }

  const unsigned = Buffer.from('<Response/>').toString('base64')
  await assert.rejects(gateway.finish(provider, callback, {}, { samlResponse: unsigned }))
  const id = await start()
  await assert.rejects(
    gateway.finish(
      provider,
      callback,
      {},
      { samlResponse: samlResponse(id, callback, certificates()) }
    )
  )
  const concurrentId = await start()
  const duplicate = samlResponse(concurrentId, callback, credentials)
  const outcomes = await Promise.allSettled([
    gateway.finish(provider, callback, {}, { samlResponse: duplicate }),
    anotherInstance.finish(provider, callback, {}, { samlResponse: duplicate })
  ])
  assert.equal(outcomes.filter(outcome => outcome.status === 'fulfilled').length, 1)
  const metadata = gateway.metadata(provider, callback)
  assert.ok(metadata.includes(callback))
  assert.ok(!metadata.includes('PRIVATE KEY'))
})
