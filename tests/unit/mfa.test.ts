import { test } from 'node:test'
import assert from 'node:assert/strict'
import { TotpAuthenticator } from '~~/server/features/auth/infrastructure/totp-authenticator'
import { mfaSignInSchema, mfaManageSchema } from '#shared/domain/mfa'

// RFC 6238 SHA-1 vectors, truncated to the six digits used by authenticator apps.
test('authenticator verifies standard TOTP vectors and rejects stale or malformed codes', async () => {
  const authenticator = new TotpAuthenticator()
  const secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'

  for (const [seconds, code] of [
    [59, '287082'],
    [1111111109, '081804'],
    [1111111111, '050471'],
    [1234567890, '005924'],
    [2000000000, '279037'],
    [20000000000, '353130']
  ] as const) {
    assert.equal(authenticator.verify(secret, code, seconds * 1000), Math.floor(seconds / 30))
  }

  assert.equal(authenticator.verify(secret, '287082', 180000), null)
  assert.equal(authenticator.verify(secret, '12345', 59000), null)
  const enrollment = await authenticator.enroll('analyst@example.test')
  assert.match(enrollment.uri, /^otpauth:\/\/totp\//)
  assert.equal(new URL(enrollment.uri).searchParams.get('issuer'), 'Observed')
  assert.match(enrollment.qrCode, /^data:image\/png;base64,/)
})

test('MFA contracts accept authenticator or recovery proofs without accepting account targets', () => {
  const challengeToken = 'a'.repeat(64)
  assert.equal(
    mfaSignInSchema.safeParse({
      challengeToken,
      code: '123456'
    }).success,
    true
  )
  assert.equal(
    mfaSignInSchema.safeParse({
      challengeToken,
      code: 'abcde-12345-abcde-12345'
    }).success,
    true
  )

  for (const code of ['12345', 'bad', '<script>', '0'.repeat(100)]) {
    assert.equal(
      mfaSignInSchema.safeParse({
        challengeToken,
        code
      }).success,
      false
    )
  }

  assert.equal(
    mfaManageSchema.safeParse({
      password: 'password',
      code: '123456',
      userId: 'another-user'
    }).success,
    false
  )
})
