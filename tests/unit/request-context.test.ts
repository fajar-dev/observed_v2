import { test } from 'node:test'
import assert from 'node:assert/strict'
import { IncomingMessage, ServerResponse } from 'node:http'
import { Socket } from 'node:net'
import { createEvent } from 'h3'
import {
  clientIp,
  cookieOptions,
  oauthCallbackUrl,
  writeSession
} from '~~/server/http/authentication'
import type { SessionCredentials } from '~~/server/features/auth/domain/authentication.ports'

function request(headers: Record<string, string> = {}, method = 'POST') {
  const input = new IncomingMessage(new Socket())
  input.method = method
  input.url = '/api/auth/sign-in'
  input.headers = {
    host: 'observed.example.test',
    ...headers
  }

  return createEvent(input, new ServerResponse(input))
}

test('authentication follows the current host and scheme without deployment settings', () => {
  const local = request({
    host: 'localhost:3000',
    origin: 'http://localhost:3000'
  })
  assert.equal(cookieOptions(local).secure, false)
  assert.equal(
    oauthCallbackUrl(local, 'google'),
    'http://localhost:3000/api/auth/oauth/google/callback'
  )
  const secure = request({
    'x-forwarded-proto': 'https',
    'origin': 'https://observed.example.test'
  })
  assert.equal(cookieOptions(secure).secure, true)
  assert.equal(
    oauthCallbackUrl(secure, 'microsoft'),
    'https://observed.example.test/api/auth/oauth/microsoft/callback'
  )
  assert.equal(cookieOptions(secure).httpOnly, true)
  assert.equal(cookieOptions(secure).sameSite, 'lax')
  assert.equal(clientIp(request({ 'x-forwarded-for': '203.0.113.10' })), '203.0.113.10')
})

test('authentication trusts forwarded public host, port, protocol and client address', () => {
  const proxied = request({
    'host': '127.0.0.1:3000',
    'x-forwarded-host': 'observed.example.test:8443, internal.example.test',
    'x-forwarded-proto': 'https',
    'x-forwarded-for': '203.0.113.10, 10.0.0.1'
  })
  assert.equal(
    oauthCallbackUrl(proxied, 'google'),
    'https://observed.example.test:8443/api/auth/oauth/google/callback'
  )
  assert.equal(cookieOptions(proxied).secure, true)
  assert.equal(clientIp(proxied), '203.0.113.10')
  assert.equal(clientIp(request()), 'unknown')
})

test('sign-in writes secure HTTP-only session cookies for an HTTPS request', () => {
  const event = request({ 'x-forwarded-proto': 'https' })
  writeSession(event, {
    user: {},
    accessToken: 'access',
    refreshToken: 'refresh'
  } as SessionCredentials)
  const cookies = event.node.res.getHeader('set-cookie') as string[]
  assert.equal(cookies.length, 2)
  assert.ok(
    cookies.every(
      cookie =>
        cookie.includes('Secure') && cookie.includes('HttpOnly') && cookie.includes('SameSite=Lax')
    )
  )
  assert.ok(
    cookies.some(
      cookie => cookie.startsWith('observe_refresh=') && cookie.includes('Path=/api/auth')
    )
  )
})

test('Remember me controls cookie persistence without changing authentication cookie protections', () => {
  for (const rememberMe of [false, true]) {
    const event = request({ 'x-forwarded-proto': 'https' })
    writeSession(event, {
      user: {},
      accessToken: 'access',
      refreshToken: 'refresh',
      rememberMe
    } as SessionCredentials)
    const cookies = event.node.res.getHeader('set-cookie') as string[]
    assert.equal(cookies.length, 2)
    assert.ok(
      cookies.every(
        cookie =>
          cookie.includes('HttpOnly')
          && cookie.includes('Secure')
          && cookie.includes('SameSite=Lax')
      )
    )
    assert.equal(
      cookies.some(cookie => cookie.includes('Max-Age=')),
      rememberMe
    )
    assert.equal(
      cookies.some(cookie => cookie.includes('Expires=')),
      rememberMe
    )
  }
})

test('persistent refresh cookie is renewed from the current time rather than a session creation deadline', () => {
  const event = request({ 'x-forwarded-proto': 'https' })
  const now = Date.now()
  writeSession(event, {
    user: {},
    accessToken: 'access',
    refreshToken: 'rotated-refresh',
    rememberMe: true
  } as SessionCredentials)
  const cookies = event.node.res.getHeader('set-cookie') as string[]
  const refresh = cookies.find(cookie => cookie.startsWith('observe_refresh='))!
  const expiration = new Date(/Expires=([^;]+)/.exec(refresh)![1]!).getTime()
  assert.ok(expiration >= now + 364 * 24 * 60 * 60 * 1000)
  assert.ok(expiration <= Date.now() + 365 * 24 * 60 * 60 * 1000)
  assert.ok(
    cookies.some(cookie => cookie.startsWith('observe_access=') && cookie.includes('Max-Age=600'))
  )
})
