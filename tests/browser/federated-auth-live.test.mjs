import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { createHash, randomUUID } from 'node:crypto'
import { inflateRawSync } from 'node:zlib'
import { generateKeyPair, exportJWK, SignJWT } from 'jose'
import pg from 'pg'
import { baseUrl } from './environment.mjs'
import { certificates, samlResponse } from '../support/saml-fixture.ts'

const connection = process.env.AUTH_TEST_DATABASE_URL

test(
  'compiled authentication endpoints configure fixed providers and complete browser-bound OIDC and signed SAML flows',
  {
    skip: !connection,
    timeout: 120000
  },
  async () => {
    assert.ok(
      new URL(connection).pathname.endsWith('_test'),
      'Use an isolated authentication database'
    )
    assert.ok(
      ['127.0.0.1', 'localhost'].includes(new URL(baseUrl).hostname),
      'Use a local QA server'
    )
    const database = new pg.Pool({ connectionString: connection })
    const keys = await generateKeyPair('RS256')
    const publicKey = await exportJWK(keys.publicKey)
    const codes = new Map()
    let issuer = ''
    const diagnostics = []
    const identity = createServer(async (req, res) => {
      try {
        diagnostics.push(req.method + ' ' + req.url)
        let result

        if (req.url.includes('.well-known')) {
          result = {
            issuer,
            authorization_endpoint: issuer + '/authorize',
            token_endpoint: issuer + '/token',
            jwks_uri: issuer + '/jwks',
            response_types_supported: ['code'],
            subject_types_supported: ['public'],
            id_token_signing_alg_values_supported: ['RS256']
          }
        } else if (req.url === '/jwks') {
          result = {
            keys: [
              {
                ...publicKey,
                kid: 'synthetic-company-oidc',
                use: 'sig',
                alg: 'RS256'
              }
            ]
          }
        } else if (req.url === '/token') {
          const chunks = []

          for await (const chunk of req) {
            chunks.push(chunk)
          }

          const params = new URLSearchParams(Buffer.concat(chunks).toString())
          const code = codes.get(params.get('code'))
          assert.ok(code)
          codes.delete(params.get('code'))
          assert.deepEqual(
            Buffer.from(req.headers.authorization.slice(6), 'base64')
              .toString()
              .split(':')
              .map(decodeURIComponent),
            ['synthetic-client', 'synthetic-client-secret']
          )
          assert.equal(
            createHash('sha256').update(params.get('code_verifier')).digest('base64url'),
            code.challenge
          )
          assert.equal(params.get('redirect_uri'), code.callback)
          result = {
            access_token: 'synthetic-access',
            token_type: 'Bearer',
            id_token: await new SignJWT({
              nonce: code.nonce,
              email: code.email,
              email_verified: true,
              name: 'Synthetic SSO member',
              role: 'admin'
            })
              .setProtectedHeader({
                alg: 'RS256',
                kid: 'synthetic-company-oidc'
              })
              .setIssuer(issuer)
              .setAudience('synthetic-client')
              .setSubject(code.subject)
              .setIssuedAt()
              .setExpirationTime('5m')
              .sign(keys.privateKey)
          }
        } else {
          res.writeHead(404)
          res.end()

          return
        }

        res.writeHead(200, { 'content-type': 'application/json' })
        res.end(JSON.stringify(result))
      } catch (error) {
        diagnostics.push(error.message)
        res.writeHead(400, { 'content-type': 'application/json' })
        res.end(JSON.stringify({ error: 'Synthetic identity request rejected' }))
      }
    })
    await new Promise(resolve => identity.listen(0, '127.0.0.1', resolve))
    issuer = 'http://127.0.0.1:' + identity.address().port
    const cookies = response =>
      response.headers
        .getSetCookie()
        .map(value => value.split(';')[0])
        .join('; ')
    const access = response =>
      response.headers
        .getSetCookie()
        .find(value => value.startsWith('observe_access='))
        ?.split(';')[0]
        .slice('observe_access='.length)

    async function api(path, { token, body, method = 'GET', headers = {} } = {}) {
      return fetch(baseUrl + '/api/' + path, {
        method,
        redirect: 'manual',
        headers: {
          ...(token ? { authorization: 'Bearer ' + token } : {}),
          ...(body ? { 'content-type': 'application/json' } : {}),
          ...headers
        },
        ...(body ? { body: JSON.stringify(body) } : {})
      })
    }

    try {
      const config = (await (await api('auth/config')).json()).data
      const owners = (await database.query('SELECT email,name FROM observe.users')).rows

      if (!config.setupRequired) {
        assert.ok(
          owners.some(
            user =>
              user.email === 'auth-admin@example.test' && user.name === 'Synthetic administrator'
          ),
          'Refuse to change a non-fixture installation'
        )
      } else {
        assert.equal(owners.length, 0, 'Use an empty isolated database matching the QA server')
      }

      const setup = await api(config.setupRequired ? 'auth/setup' : 'auth/sign-in', {
        method: 'POST',
        body: {
          name: 'Synthetic administrator',
          email: 'auth-admin@example.test',
          password: 'isolated-federation-password'
        }
      })
      assert.equal(setup.status, 200)
      const admin = (await setup.json()).data.accessToken
      assert.ok(admin)
      const list = (await (await api('auth-providers', { token: admin })).json()).data
      assert.deepEqual(list.items.map(row => row.id).sort(), [
        'google',
        'microsoft',
        'oidc',
        'saml'
      ])
      assert.ok(
        list.items.every(row =>
          row.callbackUrl.startsWith('https://observed.example.test/api/auth/sso/')
        )
      )
      assert.equal((await api('auth-providers')).status, 401)
      assert.equal(
        (
          await api('auth-providers', {
            token: admin,
            method: 'POST',
            body: {}
          })
        ).status,
        403
      )
      const localUser = await api('users', {
        token: admin,
        method: 'POST',
        body: {
          name: 'Synthetic viewer',
          email: 'auth-viewer@example.test',
          role: 'viewer',
          enabled: true,
          password: 'isolated-viewer-password'
        }
      })
      assert.ok([200, 409].includes(localUser.status))
      const viewer = (
        await (
          await api('auth/sign-in', {
            method: 'POST',
            body: {
              email: 'auth-viewer@example.test',
              password: 'isolated-viewer-password'
            }
          })
        ).json()
      ).data
      assert.equal((await api('auth-providers', { token: viewer.accessToken })).status, 403)
      const oidcBody = {
        kind: 'oidc',
        enabled: true,
        allowSignup: true,
        settings: {
          issuer,
          clientId: 'synthetic-client',
          clientSecret: 'synthetic-client-secret',
          tokenEndpointAuthMethod: 'client_secret_basic'
        }
      }
      assert.equal(
        (
          await api('auth-providers/oidc', {
            token: admin,
            method: 'PUT',
            body: {
              ...oidcBody,
              name: 'Renamed provider'
            }
          })
        ).status,
        422
      )
      const saved = await api('auth-providers/oidc', {
        token: admin,
        method: 'PUT',
        body: oidcBody
      })
      assert.equal(saved.status, 200)
      const detail = (await saved.json()).data
      assert.equal(detail.hasClientSecret, true)
      assert.equal(detail.settings.clientSecret, undefined)
      assert.equal(detail.settings.publicUrl, undefined)
      assert.equal(
        (await (await api('auth/config')).json()).data.providers.find(
          provider => provider.id === 'oidc'
        ).name,
        'OIDC'
      )

      async function oidcFlow({
        email = 'oidc-member-' + randomUUID() + '@example.test',
        subject = 'synthetic-subject',
        link = false
      } = {}) {
        const begin = await api('auth/sso/oidc' + (link ? '?link=1' : ''), {
          token: link ? admin : undefined,
          headers: { 'x-forwarded-host': 'untrusted.example.test' }
        })
        assert.equal(begin.status, 302)
        const location = new URL(begin.headers.get('location'))
        const state = location.searchParams.get('state')
        const code = randomUUID()
        assert.equal(
          location.searchParams.get('redirect_uri'),
          'https://observed.example.test/api/auth/sso/oidc/callback'
        )
        codes.set(code, {
          nonce: location.searchParams.get('nonce'),
          challenge: location.searchParams.get('code_challenge'),
          callback: location.searchParams.get('redirect_uri'),
          email,
          subject
        })

        return {
          url: 'auth/sso/oidc/callback?code=' + code + '&state=' + state,
          cookie: cookies(begin)
        }
      }

      const flow = await oidcFlow()
      const complete = await api(flow.url, { headers: { cookie: flow.cookie } })
      assert.equal(complete.status, 303)
      assert.equal(complete.headers.get('location'), '/', JSON.stringify(diagnostics))
      const member = (await (await api('auth/me', { token: access(complete) })).json()).data
      assert.equal(member.role, 'viewer')
      const replay = await api(flow.url, { headers: { cookie: flow.cookie } })
      assert.equal(replay.headers.get('location'), '/sign-in?error=sso')
      assert.equal(access(replay), undefined)
      const conflict = await oidcFlow({
        email: 'auth-admin@example.test',
        subject: 'unlinked-admin-impostor'
      })
      assert.equal(
        (await api(conflict.url, { headers: { cookie: conflict.cookie } })).headers.get('location'),
        '/sign-in?error=sso'
      )
      const link = await oidcFlow({
        email: 'auth-admin@example.test',
        subject: 'explicitly-linked-admin',
        link: true
      })
      const linked = await api(link.url, { headers: { cookie: link.cookie } })
      assert.equal(linked.headers.get('location'), '/profile?linked=1')
      assert.equal(access(linked), undefined)
      assert.ok(
        (await (await api('auth/providers', { token: admin })).json()).data.includes('oidc')
      )
      const signing = certificates()
      const samlBody = {
        kind: 'saml',
        enabled: true,
        allowSignup: true,
        settings: {
          idpEntityId: 'https://identity.example.test/entity',
          entryPoint: 'https://identity.example.test/sso',
          idpCert: signing.cert,
          spEntityId: 'https://observed.example.test/sp',
          emailClaim: 'email',
          nameClaim: 'name'
        }
      }
      assert.equal(
        (
          await api('auth-providers/saml', {
            token: admin,
            method: 'PUT',
            body: samlBody
          })
        ).status,
        200
      )
      const metadata = await api('auth/sso/saml/metadata')
      assert.equal(metadata.status, 200)
      assert.ok(metadata.headers.get('content-type').includes('application/samlmetadata+xml'))
      assert.ok(
        (await metadata.text()).includes('https://observed.example.test/api/auth/sso/saml/callback')
      )
      const beginSaml = await api('auth/sso/saml')
      assert.equal(beginSaml.status, 302)
      assert.ok(
        beginSaml.headers
          .getSetCookie()
          .some(value => value.includes('SameSite=None') && value.includes('Secure'))
      )
      const location = new URL(beginSaml.headers.get('location'))
      const relay = location.searchParams.get('RelayState')
      const request = inflateRawSync(
        Buffer.from(location.searchParams.get('SAMLRequest'), 'base64')
      ).toString()
      const requestId = /\bID="([^"]+)"/.exec(request)[1]
      const encoded = new URLSearchParams({
        RelayState: relay,
        SAMLResponse: samlResponse(
          requestId,
          'https://observed.example.test/api/auth/sso/saml/callback',
          signing
        )
      })
      const saml = await fetch(baseUrl + '/api/auth/sso/saml/callback', {
        method: 'POST',
        redirect: 'manual',
        headers: {
          'content-type': 'application/x-www-form-urlencoded',
          'cookie': cookies(beginSaml)
        },
        body: encoded
      })
      assert.equal(saml.status, 303)
      assert.equal(saml.headers.get('location'), '/')
      assert.equal(
        (await (await api('auth/me', { token: access(saml) })).json()).data.role,
        'viewer'
      )
      const samlReplay = await fetch(baseUrl + '/api/auth/sso/saml/callback', {
        method: 'POST',
        redirect: 'manual',
        headers: {
          'content-type': 'application/x-www-form-urlencoded',
          'cookie': cookies(beginSaml)
        },
        body: encoded
      })
      assert.equal(samlReplay.headers.get('location'), '/sign-in?error=sso')
      const activity = (await (await api('activity-logs?limit=100', { token: admin })).json()).data
      assert.ok(activity.items.some(entry => entry.area === 'authProvider'))
      assert.ok(!JSON.stringify(activity).includes('synthetic-client-secret'))
    } finally {
      await database.end()
      identity.close()
      await once(identity, 'close')
    }
  }
)
