import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hkdfSync, randomBytes, randomUUID } from 'node:crypto'
import { SignJWT, generateKeyPair, exportJWK } from 'jose'
import { ScryptPasswordHasher } from '~~/server/features/auth/infrastructure/scrypt-password-hasher'
import { JwtAccessTokens } from '~~/server/features/auth/infrastructure/jwt-access-tokens'
import { OidcIdentityGateway } from '~~/server/features/auth-providers/infrastructure/oidc-identity.gateway'
import { authProviderSettingsSchema } from '#shared/domain/auth-provider'
import type { ProviderConfiguration } from '~~/server/features/auth-providers/domain/auth-provider.ports'
import { isAllowed, isPublicAuthRoute } from '~~/server/http/access-policy'
import { readApplicationConfiguration } from '~~/server/bootstrap/configuration'
import {
  notificationPreferencesSchema,
  setupSchema,
  userInputSchema,
  signInSchema,
  profileFormSchema
} from '#shared/domain/auth'

test('public company configuration trims its runtime value and defaults blank values', () => {
  const environment = {
    DATABASE_URL: 'postgresql://fixture:fixture@127.0.0.1/observed_test',
    OBSERVE_SECRET_KEY: Buffer.alloc(32, 1).toString('base64')
  }
  assert.equal(readApplicationConfiguration(environment).company, 'AMTI')
  assert.equal(
    readApplicationConfiguration({
      ...environment,
      APP_COMPANY: '   '
    }).company,
    'AMTI'
  )
  assert.equal(
    readApplicationConfiguration({
      ...environment,
      APP_COMPANY: '  Structure Lab  '
    }).company,
    'Structure Lab'
  )
})

test('authorization separates viewer, editor and administrator capabilities', () => {
  for (const role of ['viewer', 'editor', 'admin'] as const) {
    assert.ok(isAllowed(role, 'dashboards/123', 'GET'))
    assert.ok(isAllowed(role, 'queries', 'POST'))
    assert.ok(isAllowed(role, 'variables/resolve', 'POST'))
    assert.ok(isAllowed(role, 'auth/mfa', 'GET'))

    for (const path of ['enroll', 'confirm', 'disable', 'recovery-codes']) {
      assert.ok(isAllowed(role, 'auth/mfa/' + path, 'POST'))
    }

    assert.ok(isAllowed(role, 'auth/notification-preferences', 'PUT'))
    assert.equal(isAllowed(role, 'auth/notification-preferences', 'GET'), false)
    assert.equal(isAllowed(role, 'dashboards', 'POST'), role !== 'viewer')
    assert.equal(isAllowed(role, 'alert-rules/123/evaluate', 'POST'), role !== 'viewer')
    assert.equal(isAllowed(role, 'data-sources', 'POST'), role === 'admin')
    assert.equal(isAllowed(role, 'alert-hooks/123/test', 'POST'), role === 'admin')
    assert.equal(isAllowed(role, 'alert-hooks', 'GET'), role === 'admin')
    assert.ok(isAllowed(role, 'alert-hooks/options', 'GET'))
    assert.equal(isAllowed(role, 'users', 'GET'), role === 'admin')
    assert.equal(isAllowed(role, 'users/123', 'PUT'), role === 'admin')
  }

  assert.equal(isAllowed('viewer', 'auth/future-admin-endpoint', 'GET'), false)
  assert.equal(isAllowed('editor', 'future-admin-endpoint', 'GET'), false)
  assert.ok(isPublicAuthRoute('auth/sign-in', 'POST'))
  assert.ok(isPublicAuthRoute('auth/sso/google/callback', 'GET'))
  assert.ok(isPublicAuthRoute('auth/mfa/verify', 'POST'))

  for (const path of ['enroll', 'confirm', 'disable', 'recovery-codes']) {
    assert.equal(isPublicAuthRoute('auth/mfa/' + path, 'POST'), false)
  }

  assert.equal(isPublicAuthRoute('auth/me', 'GET'), false)
  assert.equal(isPublicAuthRoute('auth/profile', 'PUT'), false)
  assert.equal(isPublicAuthRoute('auth/sso/unknown', 'GET'), false)
})

test('password hashes are salted and incorrect or malformed passwords fail verification', async () => {
  const hasher = new ScryptPasswordHasher()
  const password = 'a-long-password-for-tests'
  const first = await hasher.hash(password)
  assert.notEqual(first, await hasher.hash(password))
  assert.ok(await hasher.verify(password, first))
  assert.equal(await hasher.verify('incorrect', first), false)
  assert.equal(await hasher.verify(password, 'invalid'), false)
  assert.equal(
    userInputSchema.safeParse({
      name: 'Name',
      email: 'test@example.test',
      role: 'admin',
      password: 'short'
    }).success,
    false
  )
  assert.equal(
    setupSchema.safeParse({
      name: 'Name',
      email: 'test@example.test',
      password: 'short'
    }).success,
    false
  )
  assert.equal(
    setupSchema.safeParse({
      name: 'Name',
      email: 'test@example.test',
      password
    }).success,
    true
  )
})

test('JWTs enforce signature issuer audience expiry and session claims', async () => {
  const secret = randomBytes(32).toString('base64')
  const tokens = new JwtAccessTokens(secret)
  const userId = randomUUID()
  const sessionId = randomUUID()
  const token = await tokens.issue(userId, sessionId)
  assert.deepEqual(await tokens.verify(token), {
    userId,
    sessionId
  })
  await assert.rejects(new JwtAccessTokens(randomBytes(32).toString('base64')).verify(token))
  await assert.rejects(tokens.verify(token + 'tampered'))
  const key = new Uint8Array(
    hkdfSync('sha256', Buffer.from(secret, 'base64'), 'observe-auth', 'jwt-access-v1', 32)
  )

  for (const [issuer, audience, expiry] of [
    ['wrong', 'observe-api', '5m'],
    ['observe', 'other', '5m'],
    ['observe', 'observe-api', '-1s']
  ]) {
    const invalid = await new SignJWT({ sid: sessionId })
      .setProtectedHeader({
        alg: 'HS256',
        typ: 'JWT'
      })
      .setSubject(userId)
      .setIssuer(issuer!)
      .setAudience(audience!)
      .setExpirationTime(expiry!)
      .sign(key)
    await assert.rejects(tokens.verify(invalid))
  }
})

test('OIDC validates PKCE state nonce and verified Google email using a simulated provider', async () => {
  const { privateKey, publicKey } = await generateKeyPair('RS256')
  const jwk = await exportJWK(publicKey)
  let nonce = ''
  let verified = true
  let grantCalls = 0
  let signingKey = privateKey
  const fakeFetch: NonNullable<ConstructorParameters<typeof OidcIdentityGateway>[0]> = async (
    _url,
    init
  ) => {
    const url = String(_url)

    if (url.includes('.well-known')) {
      return Response.json({
        issuer: 'https://accounts.google.com',
        authorization_endpoint: 'https://accounts.google.com/authorize',
        token_endpoint: 'https://accounts.google.com/token',
        jwks_uri: 'https://accounts.google.com/jwks',
        response_types_supported: ['code'],
        subject_types_supported: ['public'],
        id_token_signing_alg_values_supported: ['RS256']
      })
    }

    if (url.endsWith('/jwks')) {
      return Response.json({
        keys: [
          {
            ...jwk,
            kid: 'test-key',
            use: 'sig',
            alg: 'RS256'
          }
        ]
      })
    }

    if (url.endsWith('/token')) {
      grantCalls++
      const params = new URLSearchParams(String(init?.body))
      assert.ok(params.get('code_verifier'))
      assert.equal(
        params.get('redirect_uri'),
        'https://observe.example.test/api/auth/sso/google/callback'
      )
      const idToken = await new SignJWT({
        nonce,
        email: 'person@example.test',
        email_verified: verified,
        name: 'Person'
      })
        .setProtectedHeader({
          alg: 'RS256',
          kid: 'test-key'
        })
        .setIssuer('https://accounts.google.com')
        .setAudience('test-client')
        .setSubject('provider-subject')
        .setIssuedAt()
        .setExpirationTime('5m')
        .sign(signingKey)

      return Response.json({
        access_token: 'provider-token',
        token_type: 'Bearer',
        id_token: idToken
      })
    }

    throw new Error('Unexpected provider URL')
  }

  const providers = new OidcIdentityGateway(fakeFetch)
  const provider: ProviderConfiguration = {
    id: 'google',
    kind: 'google',
    name: 'Google',
    enabled: true,
    allowSignup: false,
    revision: randomUUID(),
    identityScope: 'test',
    publicUrl: 'https://observed.example.test',
    settings: authProviderSettingsSchema.parse({
      clientId: 'test-client',
      clientSecret: 'test-secret'
    })
  }
  const callback = 'https://observe.example.test/api/auth/sso/google/callback'
  const { data: flow, url } = await providers.start(provider, callback, randomUUID())
  nonce = flow.nonce
  assert.equal(new URL(url).searchParams.get('code_challenge_method'), 'S256')
  assert.ok(new URL(url).searchParams.get('code_challenge'))
  const success = new URL(callback + '?code=test-code&state=' + flow.state)
  assert.equal(
    (await providers.finish(provider, callback, flow, { url: success })).subject,
    'provider-subject'
  )
  await assert.rejects(
    providers.finish(provider, callback, flow, { url: new URL(callback + '?code=bad&state=wrong') })
  )
  assert.equal(grantCalls, 1)
  nonce = 'wrong-nonce'
  await assert.rejects(providers.finish(provider, callback, flow, { url: success }))
  nonce = flow.nonce
  verified = false
  await assert.rejects(providers.finish(provider, callback, flow, { url: success }))
  verified = true
  signingKey = (await generateKeyPair('RS256')).privateKey
  await assert.rejects(providers.finish(provider, callback, flow, { url: success }))
})

test('Microsoft OIDC restricts tenant and validates signed ID tokens before returning an identity', async () => {
  const tenant = randomUUID()
  const issuer = `https://login.microsoftonline.com/${tenant}/v2.0`
  const { privateKey, publicKey } = await generateKeyPair('RS256')
  const jwk = await exportJWK(publicKey)
  let nonce = ''
  let returnedTenant = tenant
  const fakeFetch: NonNullable<
    ConstructorParameters<typeof OidcIdentityGateway>[0]
  > = async (input) => {
    const url = String(input)

    if (url.includes('.well-known')) {
      return Response.json({
        issuer,
        authorization_endpoint: issuer + '/authorize',
        token_endpoint: issuer + '/token',
        jwks_uri: issuer + '/jwks',
        response_types_supported: ['code'],
        subject_types_supported: ['public'],
        id_token_signing_alg_values_supported: ['RS256']
      })
    }

    if (url.endsWith('/jwks')) {
      return Response.json({
        keys: [
          {
            ...jwk,
            kid: 'microsoft-test',
            use: 'sig',
            alg: 'RS256'
          }
        ]
      })
    }

    const idToken = await new SignJWT({
      nonce,
      tid: returnedTenant,
      email: 'member@example.test',
      name: 'Member'
    })
      .setProtectedHeader({
        alg: 'RS256',
        kid: 'microsoft-test'
      })
      .setIssuer(issuer)
      .setAudience('microsoft-test-client')
      .setSubject('microsoft-subject')
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(privateKey)

    return Response.json({
      access_token: 'provider-access-token',
      token_type: 'Bearer',
      id_token: idToken
    })
  }

  const providers = new OidcIdentityGateway(fakeFetch)
  const provider: ProviderConfiguration = {
    id: 'microsoft',
    kind: 'microsoft',
    name: 'Microsoft',
    enabled: true,
    allowSignup: false,
    revision: randomUUID(),
    identityScope: 'test',
    publicUrl: 'https://observed.example.test',
    settings: authProviderSettingsSchema.parse({
      clientId: 'microsoft-test-client',
      clientSecret: 'test-secret',
      tenantId: tenant
    })
  }
  const callback = 'https://observe.example.test/api/auth/sso/microsoft/callback'
  const { data: flow } = await providers.start(provider, callback, randomUUID())
  nonce = flow.nonce
  const url = new URL(callback + '?code=test&state=' + flow.state)
  assert.equal(
    (await providers.finish(provider, callback, flow, { url })).subject,
    'microsoft-subject'
  )
  returnedTenant = randomUUID()
  await assert.rejects(providers.finish(provider, callback, flow, { url }))
})

test('notification preferences require an explicit boolean and cannot target another account', () => {
  assert.deepEqual(notificationPreferencesSchema.parse({ realtimeAlertToasts: false }), {
    realtimeAlertToasts: false
  })
  assert.deepEqual(notificationPreferencesSchema.parse({ realtimeAlertToasts: true }), {
    realtimeAlertToasts: true
  })

  for (const input of [
    {},
    { realtimeAlertToasts: 'false' },
    { realtimeAlertToasts: null },
    {
      realtimeAlertToasts: false,
      userId: 'another-account'
    }
  ]) {
    assert.equal(notificationPreferencesSchema.safeParse(input).success, false)
  }
})

test('Remember me is opt-in and accepts only a boolean in password sign-in', () => {
  const input = {
    email: 'analyst@example.test',
    password: 'test-password'
  }
  assert.equal(signInSchema.parse(input).rememberMe, false)
  assert.equal(
    signInSchema.parse({
      ...input,
      rememberMe: true
    }).rememberMe,
    true
  )
  assert.equal(
    signInSchema.safeParse({
      ...input,
      rememberMe: 'false'
    }).success,
    false
  )
})

test('profile password confirmation is required only when changing the password', () => {
  const base = { name: 'Analyst' }
  assert.equal(profileFormSchema.safeParse(base).success, true)
  const input = {
    ...base,
    currentPassword: 'current-password',
    password: 'new-password-long',
    repeatPassword: 'new-password-long'
  }
  assert.equal(profileFormSchema.safeParse(input).success, true)
  assert.equal(
    profileFormSchema.safeParse({
      ...input,
      repeatPassword: 'different-password'
    }).success,
    false
  )
  assert.equal(
    profileFormSchema.safeParse({
      ...input,
      repeatPassword: undefined
    }).success,
    false
  )
  assert.equal(
    profileFormSchema.safeParse({
      ...input,
      currentPassword: undefined
    }).success,
    false
  )
})

test('custom OIDC uses configured identity claims and Basic client authentication without accepting provider roles', async () => {
  const issuer = 'https://identity.example.test/realms/monitoring'
  const { privateKey, publicKey } = await generateKeyPair('RS256')
  const jwk = await exportJWK(publicKey)
  let nonce = ''
  let verified = true
  const gateway = new OidcIdentityGateway(async (url, options) => {
    if (String(url).includes('.well-known')) {
      return Response.json({
        issuer,
        authorization_endpoint: issuer + '/authorize',
        token_endpoint: issuer + '/token',
        jwks_uri: issuer + '/jwks',
        response_types_supported: ['code'],
        subject_types_supported: ['public'],
        id_token_signing_alg_values_supported: ['RS256']
      })
    }

    if (String(url).endsWith('/jwks')) {
      return Response.json({
        keys: [
          {
            ...jwk,
            kid: 'synthetic-oidc',
            use: 'sig',
            alg: 'RS256'
          }
        ]
      })
    }

    assert.deepEqual(
      Buffer.from(new Headers(options.headers).get('authorization')!.slice(6), 'base64')
        .toString()
        .split(':')
        .map(decodeURIComponent),
      ['custom-client', 'custom-secret']
    )

    return Response.json({
      access_token: 'synthetic-oidc-access',
      token_type: 'Bearer',
      id_token: await new SignJWT({
        nonce,
        mail: 'analyst@example.test',
        mail_verified: verified,
        displayName: 'Analyst',
        role: 'admin'
      })
        .setProtectedHeader({
          alg: 'RS256',
          kid: 'synthetic-oidc'
        })
        .setIssuer(issuer)
        .setAudience('custom-client')
        .setSubject('custom-subject')
        .setIssuedAt()
        .setExpirationTime('5m')
        .sign(privateKey)
    })
  })
  const provider: ProviderConfiguration = {
    id: 'oidc',
    kind: 'oidc',
    name: 'Company SSO',
    enabled: true,
    allowSignup: false,
    revision: randomUUID(),
    identityScope: 'synthetic',
    publicUrl: 'https://observed.example.test',
    settings: authProviderSettingsSchema.parse({
      issuer,
      clientId: 'custom-client',
      clientSecret: 'custom-secret',
      tokenEndpointAuthMethod: 'client_secret_basic',
      emailClaim: 'mail',
      nameClaim: 'displayName',
      emailVerifiedClaim: 'mail_verified'
    })
  }
  const callback = provider.publicUrl + '/api/auth/sso/oidc/callback'
  const start = await gateway.start(provider, callback, randomUUID())
  nonce = start.data.nonce!
  const response = { url: new URL(callback + '?code=synthetic-code&state=' + start.data.state) }
  assert.deepEqual(await gateway.finish(provider, callback, start.data, response), {
    subject: 'custom-subject',
    email: 'analyst@example.test',
    name: 'Analyst'
  })
  verified = false
  await assert.rejects(gateway.finish(provider, callback, start.data, response))
  provider.settings.requireVerifiedEmail = false
  assert.equal(
    (await gateway.finish(provider, callback, start.data, response)).email,
    'analyst@example.test'
  )
})
