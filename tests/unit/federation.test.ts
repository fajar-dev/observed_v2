import { MemoryAuthStore } from '../support/memory-auth-store'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { AuthProviderService } from '~~/server/features/auth-providers/application/auth-provider.service'
import { FederationService } from '~~/server/features/auth-providers/application/federation.service'
import {
  authProviderInputSchema,
  authProviderInputFromDetail,
  authProviderNames
} from '#shared/domain/auth-provider'
import type {
  ProviderRecord,
  AuthProviderRepository
} from '~~/server/features/auth-providers/domain/auth-provider.ports'
import type {
  FederatedAccounts,
  FederationGateway
} from '~~/server/features/auth-providers/domain/federation.ports'
import { CredentialVault } from '~~/server/platform/security/credential-vault'
import { collectionPage } from '#shared/domain/collection'
import type { AuthUser } from '#shared/domain/auth'

function harness() {
  const records = new Map<string, ProviderRecord>(
    ['google', 'microsoft', 'oidc', 'saml'].map(id => [
      id,
      {
        id: id as ProviderRecord['id'],
        kind: id as ProviderRecord['kind'],
        revision: randomUUID(),
        auditId: randomUUID(),
        identityScope: '',
        enabled: false,
        allowSignup: false,
        settingsCiphertext: '',
        updatedAt: new Date().toISOString()
      }
    ])
  )
  const repository: AuthProviderRepository = {
    list: async query =>
      collectionPage(
        [...records.values()].map(({
          id, kind, enabled, allowSignup, updatedAt
        }) => ({
          id,
          name: authProviderNames[id],
          kind,
          enabled,
          allowSignup,
          updatedAt
        })),
        records.size,
        query
      ),
    get: async id => records.get(id),
    enabled: async () => [...records.values()].filter(p => p.enabled),
    save: async (record) => {
      records.set(record.id, record)

      return record
    }
  }
  const vault = new CredentialVault(randomBytes(32).toString('base64'))
  let now = Date.now()
  const clock = { now: () => new Date(now) }
  const providers = new AuthProviderService(
    repository,
    vault,
    clock,
    'https://observed.example.test'
  )
  const store = new MemoryAuthStore()
  const user: AuthUser = {
    id: randomUUID(),
    email: 'engineer@example.test',
    name: 'Engineer',
    role: 'viewer',
    enabled: true,
    realtimeAlertToasts: true,
    hasPassword: true,
    mfaEnabled: false,
    createdAt: new Date().toISOString(),
    lastSignInAt: null
  }
  let sessionValid = true
  let sessions = 0
  let invalidateDuringExchange = false
  let exchanges = 0
  let linked: string | undefined
  const accounts: FederatedAccounts = {
    checkFederatedSignInLimit: async () => {},
    authenticate: async () => ({
      user,
      sessionId: 'session'
    }),
    sessionUser: async () => (sessionValid ? user : undefined),
    federatedUser: async (input) => {
      linked = input.link?.userId

      return user
    },
    createSession: async () => {
      sessions++

      return {
        user,
        sessionId: 'session',
        accessToken: 'test-access',
        refreshToken: 'test-refresh',
        rememberMe: true
      }
    }
  }
  const gateway: FederationGateway = {
    start: async (_p, _callback, state) => ({
      url: 'https://identity.example.test/?state=' + state,
      data: { state }
    }),
    finish: async () => {
      exchanges++

      if (invalidateDuringExchange) {
        sessionValid = false
      }

      return {
        subject: 'stable-id',
        email: user.email,
        name: user.name
      }
    }
  }
  const service = new FederationService(accounts, providers, gateway, gateway, store, vault, clock)
  const enable = async (id: 'google' | 'microsoft' | 'oidc' = 'google') =>
    providers.save(
      authProviderInputSchema.parse({
        kind: id,
        enabled: true,
        settings: {
          clientId: 'test-client',
          clientSecret: 'test-secret',
          tenantId: randomUUID(),
          issuer: 'https://identity.example.test'
        }
      }),
      id
    )

  return {
    providers,
    records,
    store,
    service,
    enable,
    advanceClock: () => {
      now += 600001
    },
    invalidateOnExchange: () => {
      invalidateDuringExchange = true
    },
    expireSession: () => {
      sessionValid = false
    },
    counters: () => ({
      sessions,
      exchanges,
      linked
    })
  }
}

test('four fixed providers expose redacted settings, retain secrets on edit, and preserve revisions on no-op saves', async () => {
  const f = harness()
  const detail = await f.enable()
  assert.equal(detail.hasClientSecret, true)
  assert.ok(!JSON.stringify(detail).includes('test-secret'))
  assert.ok(!f.records.get('google')!.settingsCiphertext.includes('test-secret'))
  const revision = f.records.get('google')!.revision
  await f.providers.save(authProviderInputFromDetail(detail), 'google')
  assert.equal(f.records.get('google')!.revision, revision)
  assert.equal(
    authProviderInputSchema.safeParse({
      ...authProviderInputFromDetail(detail),
      name: 'Company Google'
    }).success,
    false
  )
  assert.equal((await f.providers.get('google')).settings.clientSecret, 'test-secret')
  await assert.rejects(f.providers.save(authProviderInputFromDetail(detail), 'fifth-provider'))
  await assert.rejects(
    f.providers.save(
      authProviderInputSchema.parse({
        ...authProviderInputFromDetail(detail),
        kind: 'oidc'
      }),
      'google'
    )
  )
  assert.deepEqual(await f.providers.options(), [
    {
      id: 'google',
      kind: 'google',
      name: 'Google'
    }
  ])
})
test('federated login binds browser, provider and configuration, consumes each flow once and does not expose PKCE state', async () => {
  const f = harness()
  await f.enable()
  const start = await f.service.begin({
    provider: 'google',
    ip: 'test',
    linking: false
  })
  const complete = (patch: Record<string, unknown> = {}) =>
    f.service.complete({
      provider: 'google',
      protocol: 'oidc',
      state: start.id,
      browserToken: start.browserToken,
      userAgent: 'Test',
      ...patch
    })
  assert.deepEqual(await complete({ browserToken: 'another-browser' }), {
    kind: 'failed',
    linking: false
  })
  assert.deepEqual(await complete({ provider: 'microsoft' }), {
    kind: 'failed',
    linking: false
  })
  assert.equal((await complete()).kind, 'signed-in')
  assert.equal((await complete()).kind, 'failed')
  assert.deepEqual(f.counters(), {
    sessions: 1,
    exchanges: 1,
    linked: undefined
  })
  const changed = await f.service.begin({
    provider: 'google',
    ip: 'test',
    linking: false
  })
  const config = await f.providers.detail('google')
  await f.providers.save(
    authProviderInputSchema.parse({
      ...authProviderInputFromDetail(config),
      enabled: false
    }),
    'google'
  )
  assert.equal(
    (
      await f.service.complete({
        provider: 'google',
        protocol: 'oidc',
        state: changed.id,
        browserToken: changed.browserToken,
        userAgent: 'Test'
      })
    ).kind,
    'failed'
  )
  assert.equal(f.counters().exchanges, 1)
})
test('account linking revalidates the original session and never issues an extra sign-in', async () => {
  const f = harness()
  await f.enable()
  const start = await f.service.begin({
    provider: 'google',
    ip: 'test',
    linking: true,
    accessToken: 'local-access'
  })
  assert.equal(
    (
      await f.service.complete({
        provider: 'google',
        protocol: 'oidc',
        state: start.id,
        browserToken: start.browserToken,
        userAgent: 'Test'
      })
    ).kind,
    'linked'
  )
  assert.equal(f.counters().sessions, 0)
  const expired = await f.service.begin({
    provider: 'google',
    ip: 'test',
    linking: true,
    accessToken: 'local-access'
  })
  f.expireSession()
  assert.deepEqual(
    await f.service.complete({
      provider: 'google',
      protocol: 'oidc',
      state: expired.id,
      browserToken: expired.browserToken,
      userAgent: 'Test'
    }),
    {
      kind: 'failed',
      linking: true
    }
  )
  assert.equal(f.counters().exchanges, 1)
})
test('provider configuration validates canonical URLs, required secrets and single-tenant Microsoft settings', async () => {
  const f = harness()
  const input = authProviderInputSchema.parse({
    kind: 'oidc',
    enabled: true,
    settings: {
      issuer: 'https://identity.example.test',
      clientId: 'id',
      clientSecret: 'secret'
    }
  })

  for (const settings of [
    {
      ...input.settings,
      issuer: 'http://identity.example.test'
    },
    {
      ...input.settings,
      scope: 'profile'
    },
    {
      ...input.settings,
      clientSecret: undefined
    }
  ]) {
    await assert.rejects(
      f.providers.save(
        {
          ...input,
          settings
        },
        'oidc'
      )
    )
  }

  await assert.rejects(
    f.providers.save(
      {
        ...input,
        kind: 'microsoft',
        settings: {
          ...input.settings,
          tenantId: 'common'
        }
      },
      'microsoft'
    )
  )
})

test('flow expiry, live configuration replacement and session revocation during token exchange fail closed', async () => {
  const f = harness()
  await f.enable()
  const start = await f.service.begin({
    provider: 'google',
    ip: 'test',
    linking: false
  })
  f.advanceClock()
  assert.equal(
    (
      await f.service.complete({
        provider: 'google',
        protocol: 'oidc',
        state: start.id,
        browserToken: start.browserToken,
        userAgent: 'Test'
      })
    ).kind,
    'failed'
  )
  assert.equal(f.counters().exchanges, 0)
  const updated = harness()
  await updated.enable()
  const pending = await updated.service.begin({
    provider: 'google',
    ip: 'test',
    linking: false
  })
  const config = await updated.providers.detail('google')
  await updated.providers.save(
    authProviderInputSchema.parse({
      ...authProviderInputFromDetail(config),
      allowSignup: true
    }),
    'google'
  )
  assert.equal(
    (
      await updated.service.complete({
        provider: 'google',
        protocol: 'oidc',
        state: pending.id,
        browserToken: pending.browserToken,
        userAgent: 'Test'
      })
    ).kind,
    'failed'
  )
  assert.equal(updated.counters().exchanges, 0)
  const revoked = harness()
  await revoked.enable()
  const link = await revoked.service.begin({
    provider: 'google',
    ip: 'test',
    linking: true,
    accessToken: 'local-access'
  })
  revoked.invalidateOnExchange()
  assert.deepEqual(
    await revoked.service.complete({
      provider: 'google',
      protocol: 'oidc',
      state: link.id,
      browserToken: link.browserToken,
      userAgent: 'Test'
    }),
    {
      kind: 'failed',
      linking: true
    }
  )
  assert.equal(revoked.counters().sessions, 0)
})
