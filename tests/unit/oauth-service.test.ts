import { test } from 'node:test'
import assert from 'node:assert/strict'
import { OAuthService } from '~~/server/features/auth/application/oauth.service'
import type {
  OAuthAccounts,
  IdentityProviders,
  OAuthFlow
} from '~~/server/features/auth/domain/oauth'
import type { AuthUser } from '#shared/domain/auth'

function harness() {
  const now = new Date('2026-01-01T00:00:00Z')
  const user: AuthUser = {
    id: 'account',
    name: 'Analyst',
    email: 'analyst@example.test',
    role: 'admin',
    enabled: true,
    hasPassword: true,
    mfaEnabled: false,
    realtimeAlertToasts: false,
    createdAt: now.toISOString(),
    lastSignInAt: null
  }
  const credentials = {
    user,
    sessionId: 'session',
    accessToken: 'access',
    refreshToken: 'refresh',
    rememberMe: true,
    expiresAt: new Date(now.getTime() + 100000)
  }
  const flow: OAuthFlow = {
    provider: 'google',
    verifier: 'verifier',
    state: 'state',
    nonce: 'nonce',
    expiresAt: now.getTime() + 600000
  }
  let validSession = true
  let signIns = 0
  let exchanges = 0
  let linkedUser: string | undefined
  const accounts: OAuthAccounts = {
    checkOAuthLimit: async () => {},
    authenticate: async () => ({
      user,
      sessionId: 'session'
    }),
    sessionUser: async () => (validSession ? user : undefined),
    oauthUser: async (_provider, _subject, _email, _name, linkUserId) => {
      linkedUser = linkUserId

      return user
    },
    createSession: async () => {
      signIns++

      return credentials
    }
  }
  const providers: IdentityProviders = {
    enabled: () => ['google'],
    start: async (_provider, _callback, link) => ({
      flow: {
        ...flow,
        linkUserId: link?.userId,
        linkSessionId: link?.sessionId
      },
      url: 'https://identity.example.test/authorize'
    }),
    finish: async () => {
      exchanges++

      return {
        subject: 'subject',
        email: user.email,
        name: user.name
      }
    }
  }
  const vault = {
    encrypt: (value: string) => 'encrypted:' + value,
    decrypt: (value: string) => {
      if (!value.startsWith('encrypted:')) {
        throw new Error('Invalid state')
      }

      return value.slice(10)
    }
  }
  const service = new OAuthService(accounts, providers, vault, { now: () => now })
  const callback = 'https://observed.example.test/api/observe/auth/oauth/google/callback'
  const complete = (value: Partial<OAuthFlow> = {}) =>
    service.complete({
      provider: 'google',
      callback,
      url: new URL(callback + '?code=test'),
      userAgent: 'Test browser',
      state: vault.encrypt(
        JSON.stringify({
          ...flow,
          ...value
        })
      )
    })

  return {
    service,
    complete,
    credentials,
    callback,
    invalidate: () => {
      validSession = false
    },
    counters: () => ({
      signIns,
      exchanges,
      linkedUser
    })
  }
}

test('OAuth application flow seals state and creates a session only after identity verification', async () => {
  const fixture = harness()
  const start = await fixture.service.begin({
    provider: 'google',
    callback: fixture.callback,
    ip: '127.0.0.1',
    linking: false
  })
  assert.ok(start.state.startsWith('encrypted:'))
  assert.deepEqual(await fixture.complete(), {
    kind: 'signed-in',
    credentials: fixture.credentials
  })
  assert.deepEqual(fixture.counters(), {
    signIns: 1,
    exchanges: 1,
    linkedUser: undefined
  })
})

test('OAuth account linking requires the original live session and never issues another sign-in', async () => {
  const fixture = harness()
  assert.deepEqual(
    await fixture.complete({
      linkUserId: 'account',
      linkSessionId: 'session'
    }),
    { kind: 'linked' }
  )
  assert.deepEqual(fixture.counters(), {
    signIns: 0,
    exchanges: 1,
    linkedUser: 'account'
  })
  fixture.invalidate()
  assert.deepEqual(
    await fixture.complete({
      linkUserId: 'account',
      linkSessionId: 'session'
    }),
    {
      kind: 'failed',
      linking: true
    }
  )
  assert.equal(fixture.counters().exchanges, 1)
})

test('OAuth rejects malformed, expired and cross-provider state before exchanging a code', async () => {
  const fixture = harness()

  for (const patch of [{ expiresAt: 0 }, { provider: 'microsoft' as const }, { state: '' }]) {
    assert.deepEqual(await fixture.complete(patch), {
      kind: 'failed',
      linking: false
    })
  }

  assert.equal(fixture.counters().exchanges, 0)
})
