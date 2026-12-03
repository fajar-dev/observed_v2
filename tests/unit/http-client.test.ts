import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ApplicationApi } from '../../app/shared/http/application-api'
import { SessionRenewal } from '../../app/shared/http/session-renewal'
import type { ApiFetcher } from '../../app/shared/http/application-api'

function sessionFailure() {
  return {
    statusCode: 401,
    response: {
      headers: new Headers({ 'WWW-Authenticate': 'Bearer realm="Observed", error="invalid_token"' })
    }
  }
}

test('parallel requests share one session renewal and retry once', async () => {
  let refreshes = 0
  let valid = false
  const fetcher: ApiFetcher = async <T>(path: string) => {
    if (path === '/api/observe/auth/session') {
      return { user: valid ? { id: 'user' } : null } as T
    }

    if (path === '/api/observe/auth/refresh') {
      refreshes++
      await new Promise(resolve => setTimeout(resolve, 5))
      valid = true

      return {} as T
    }

    if (!valid) {
      throw sessionFailure()
    }

    return { ok: true } as T
  }

  const renewal = new SessionRenewal(fetcher, action => action())
  const api = new ApplicationApi(
    fetcher,
    () => renewal.renew(),
    async () => assert.fail('Valid sessions must not expire')
  )
  const results = await Promise.all(
    Array.from({ length: 8 }, () => api.request<{ ok: boolean }>('dashboards'))
  )
  assert.equal(refreshes, 1)
  assert.ok(results.every(result => result.ok))
})

test('public authentication does not recursively refresh, while private auth routes renew', async () => {
  let renews = 0
  let expirations = 0
  const fetcher: ApiFetcher = async () => {
    throw sessionFailure()
  }

  const api = new ApplicationApi(
    fetcher,
    async () => {
      renews++
    },
    async () => {
      expirations++
    }
  )
  await assert.rejects(api.request('auth/sign-in', { method: 'POST' }))
  assert.equal(renews, 0)
  await assert.rejects(api.request('auth/profile', { method: 'PUT' }))
  assert.equal(renews, 1)
  assert.equal(expirations, 1)
})

test('network failures and cancelled requests do not expire a session', async () => {
  let expired = false
  const fetcher: ApiFetcher = async () => {
    throw { statusCode: 503 }
  }

  const api = new ApplicationApi(
    fetcher,
    async () => assert.fail('Do not refresh a 503'),
    async () => {
      expired = true
    }
  )
  await assert.rejects(api.request('dashboards'))
  assert.equal(expired, false)
})

test('an invalid protected MFA proof does not renew, retry or sign out a valid session', async () => {
  let calls = 0
  let renews = 0
  let expirations = 0
  const failure = {
    statusCode: 401,
    statusMessage: 'Invalid or already used verification code.'
  }
  const api = new ApplicationApi(
    async () => {
      calls++

      throw failure
    },
    async () => {
      renews++
    },
    async () => {
      expirations++
    }
  )
  await assert.rejects(
    api.request('auth/mfa/confirm', {
      method: 'POST',
      body: { code: '000000' }
    })
  )
  assert.equal(calls, 1)
  assert.equal(renews, 0)
  assert.equal(expirations, 0)
})

test('a failed refresh expires the session, while a business 401 after renewal does not', async () => {
  let expirations = 0
  const revoked = new ApplicationApi(
    async () => {
      throw sessionFailure()
    },
    async () => {
      throw { statusCode: 401 }
    },
    async () => {
      expirations++
    }
  )
  await assert.rejects(revoked.request('dashboards'))
  assert.equal(expirations, 1)
  let requests = 0
  const valid = new ApplicationApi(
    async () => {
      if (++requests === 1) {
        throw sessionFailure()
      }

      throw {
        statusCode: 401,
        statusMessage: 'Invalid verification code'
      }
    },
    async () => {},
    async () => {
      expirations++
    }
  )
  await assert.rejects(
    valid.request('auth/mfa/confirm', {
      method: 'POST',
      body: { code: '000000' }
    })
  )
  assert.equal(expirations, 1)
})
