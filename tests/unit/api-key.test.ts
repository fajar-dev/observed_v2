import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ApiKeyService } from '~~/server/features/auth/application/api-key.service'
import { HashedApiKeyVerifier } from '~~/server/features/auth/infrastructure/api-key-verifier'
import { isApiKeyAllowed } from '~~/server/http/access-policy'
import { readApplicationConfiguration } from '~~/server/bootstrap/configuration'
import { activityActorSchema, activityActorEmail } from '#shared/domain/activity'
import { sanitizeLogData } from '~~/server/platform/logging/log-sanitizer'

const credential = 'isolated-fixture-api-key-'.repeat(3)

test('external API keys are optional, validated server configuration and never match blank or malformed input', () => {
  const environment = {
    DATABASE_URL: 'postgresql://fixture:fixture@127.0.0.1/observed_test',
    OBSERVE_SECRET_KEY: Buffer.alloc(32, 1).toString('base64')
  }
  assert.equal(readApplicationConfiguration(environment).apiKey, '')
  assert.equal(
    readApplicationConfiguration({
      ...environment,
      APP_API_KEY: credential
    }).apiKey,
    credential
  )

  for (const invalid of ['short', 'x'.repeat(257), ' '.repeat(64), 'x'.repeat(40) + '\n']) {
    assert.throws(
      () =>
        readApplicationConfiguration({
          ...environment,
          APP_API_KEY: invalid
        }),
      { statusCode: 503 }
    )
  }

  assert.equal(new HashedApiKeyVerifier('').verify(credential), false)
  const verifier = new HashedApiKeyVerifier(credential)
  assert.equal(verifier.verify(credential), true)

  for (const invalid of [
    '',
    'short',
    credential + 'x',
    'x'.repeat(credential.length),
    credential + ',' + credential,
    ' ' + credential,
    credential + '\n'
  ]) {
    assert.equal(verifier.verify(invalid), false)
  }

  assert.ok(!verifier.queryOwner.includes(credential))
  assert.notEqual(verifier.queryOwner, new HashedApiKeyVerifier(credential + 'x').queryOwner)
})

test('external authentication requires completed setup and has a stable non-user identity', async () => {
  let setup = false
  const service = new ApiKeyService(new HashedApiKeyVerifier(credential), {
    isSetupComplete: async () => setup
  })
  await assert.rejects(() => service.authenticate('invalid'), { statusCode: 401 })
  await assert.rejects(() => service.authenticate(credential), { statusCode: 403 })
  setup = true
  const principal = await service.authenticate(credential)
  assert.deepEqual(principal.actor, {
    type: 'external',
    name: 'External System'
  })
  assert.equal((await service.authenticate(credential)).queryOwner, principal.queryOwner)
  assert.equal('user' in principal, false)
  assert.equal('sessionId' in principal, false)
  assert.equal(activityActorSchema.safeParse(principal.actor).success, true)
  assert.equal(activityActorEmail(principal.actor), undefined)
})

test('API-key access covers administrative resource operations without personal authentication', () => {
  for (const [path, method] of [
    ['dashboards', 'GET'],
    ['dashboards/a', 'PUT'],
    ['dashboards/a/permanent', 'DELETE'],
    ['alert-rules/a/restore', 'POST'],
    ['queries', 'POST'],
    ['queries/results/a', 'GET'],
    ['variables/resolve', 'POST'],
    ['data-sources', 'POST'],
    ['users/a', 'DELETE'],
    ['auth-providers/google', 'PUT'],
    ['notifications/stream', 'GET'],
    ['activity-logs', 'GET']
  ]) {
    assert.equal(isApiKeyAllowed(path, method), true, path)
  }

  for (const path of [
    'auth/setup',
    'auth/sign-in',
    'auth/refresh',
    'auth/me',
    'auth/profile',
    'auth/mfa',
    'auth/providers',
    'auth/sessions',
    'unknown-api'
  ]) {
    for (const method of ['GET', 'POST', 'PUT', 'DELETE']) {
      assert.equal(isApiKeyAllowed(path, method), false, path)
    }
  }
})

test('operational diagnostics redact API-key fields and text', () => {
  const sanitized = sanitizeLogData({
    'APP_API_KEY': credential,
    'apiKey': credential,
    'x-api-key': credential,
    'message': 'APP_API_KEY=' + credential + ' x-api-key: ' + credential
  })
  assert.equal(JSON.stringify(sanitized).includes(credential), false)
})

test('fetch adapters preserve an empty API-key attempt rather than falling back to cookies', async () => {
  const { preserveApiKeyHeader } = await import('~~/server/http/api-key-headers')
  assert.equal(preserveApiKeyHeader(undefined), undefined)
  assert.equal(preserveApiKeyHeader({ 'x-api-key': credential }), undefined)
  const headers = preserveApiKeyHeader({
    'x-api-key': '',
    'cookie': 'fixture-cookie'
  })
  assert.ok(headers?.has('x-api-key'))
  assert.equal(new HashedApiKeyVerifier(credential).verify(headers.get('x-api-key')!), false)
  assert.equal(headers.get('cookie'), 'fixture-cookie')
})
