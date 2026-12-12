import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { baseUrl, launchOptions } from '../../tests/browser/environment.mjs'
import { fulfillApi } from '../../tests/browser/support/api-fixture.mjs'

assert.ok(
  ['localhost', '127.0.0.1', '[::1]'].includes(new URL(baseUrl).hostname),
  'Use an isolated local QA server'
)
const output = fileURLToPath(new URL('../../docs/assets/screenshots/', import.meta.url))
const selected = new Set(process.argv.slice(2))
const names = {
  google: 'Google',
  microsoft: 'Microsoft',
  saml: 'SAML',
  oidc: 'OIDC'
}
const settings = {
  clientId: 'observed-monitoring-demo',
  tenantId: '00000000-0000-4000-8000-000000000000',
  issuer: 'https://identity.example.test/realms/structures',
  scope: 'openid profile email',
  tokenEndpointAuthMethod: 'client_secret_post',
  emailClaim: 'email',
  nameClaim: 'name',
  emailVerifiedClaim: 'email_verified',
  requireVerifiedEmail: true,
  idpEntityId: 'https://identity.example.test/realms/structures',
  entryPoint: 'https://identity.example.test/realms/structures/protocol/saml',
  spEntityId: 'https://monitoring.example.test/saml',
  idpCert: '',
  signRequests: false,
  signingCert: ''
}
const providers = Object.entries(names).map(([id, name]) => ({
  id,
  kind: id,
  name,
  enabled: id === 'google' || id === 'microsoft',
  allowSignup: false,
  updatedAt: '2026-01-10T08:00:00Z',
  revision: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  callbackUrl: `https://monitoring.example.test/api/auth/sso/${id}/callback`,
  settings: {
    ...settings,
    clientId:
      id === 'google'
        ? 'demo-client.apps.googleusercontent.com'
        : id === 'microsoft'
          ? '11111111-1111-4111-8111-111111111111'
          : settings.clientId
  },
  hasClientSecret: id !== 'saml',
  hasPrivateKey: id === 'saml',
  ...(id === 'saml'
    ? { metadataUrl: 'https://monitoring.example.test/api/auth/sso/saml/metadata' }
    : {})
}))
const browser = await chromium.launch(launchOptions)

try {
  const context = await browser.newContext({
    viewport: {
      width: 1440,
      height: 1300
    },
    colorScheme: 'light',
    reducedMotion: 'reduce'
  })
  const issues = []
  await context.route('**/api/**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname.replace('/api/', '')

    if (path.startsWith('_nuxt_icon/')) {
      return route.continue()
    }

    assert.equal(request.method(), 'GET', 'Screenshot capture must not save configuration')

    if (path.endsWith('/options')) {
      return fulfillApi(route, { json: [] })
    }

    if (
      [
        'dashboards',
        'alert-rules',
        'users',
        'data-sources',
        'dashboard-folders',
        'alert-hooks'
      ].includes(path)
    ) {
      return fulfillApi(route, {
        json: {
          items: [],
          pagination: {
            page: 1,
            limit: 10,
            total: 0,
            totalPages: 0
          }
        }
      })
    }

    if (path === 'auth/time-zone') {
      return fulfillApi(route, { json: { timeZone: 'UTC' } })
    }

    if (path === 'auth/session') {
      return fulfillApi(route, {
        json: {
          user: {
            id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
            name: 'Jordan Lee',
            email: 'jordan@example.test',
            role: 'admin',
            enabled: true,
            hasPassword: true,
            mfaEnabled: false
          },
          canRefresh: false
        }
      })
    }

    if (path === 'auth/config') {
      return fulfillApi(route, {
        json: {
          setupRequired: false,
          company: 'Example Structural Monitoring',
          providers: []
        }
      })
    }

    if (path === 'auth-providers') {
      return fulfillApi(route, {
        json: {
          items: providers.map(
            ({
              id, kind, name, enabled, allowSignup, updatedAt, callbackUrl
            }) => ({
              id,
              kind,
              name,
              enabled,
              allowSignup,
              updatedAt,
              callbackUrl
            })
          ),
          pagination: {
            page: 1,
            limit: 10,
            total: 4,
            totalPages: 1
          }
        }
      })
    }

    if (path.startsWith('auth-providers/')) {
      return fulfillApi(route, {
        json: providers.find(provider => provider.id === path.split('/')[1])
      })
    }

    if (path === 'notifications/stream') {
      return fulfillApi(route, {
        contentType: 'text/event-stream',
        body: 'event: notifications\ndata: {"items":[],"events":[],"cursor":"0"}\n\n'
      })
    }

    if (path === 'notifications') {
      return fulfillApi(route, {
        json: {
          items: [],
          events: [],
          cursor: '0'
        }
      })
    }

    throw new Error('Unexpected screenshot API request: ' + path)
  })
  const page = await context.newPage()
  page.on('pageerror', error => issues.push(error.message))
  page.on('console', (message) => {
    if (['warning', 'error'].includes(message.type())) {
      issues.push(message.text())
    }
  })
  await page.goto(baseUrl + '/settings?section=auth')
  await page
    .getByRole('tab', {
      name: 'Authentication',
      exact: true
    })
    .waitFor()
  await page.getByText(providers[0].callbackUrl, { exact: true }).waitFor()
  await page.evaluate(() => document.fonts.ready)
  await mkdir(output, { recursive: true })

  async function capture(name, target = page) {
    if (selected.size && !selected.has(name)) {
      return
    }

    await page.waitForLoadState('networkidle')
    await target.screenshot({
      path: output + name + '.png',
      animations: 'disabled'
    })
    console.log('Captured ' + name)
  }

  await page.setViewportSize({
    width: 1440,
    height: 1000
  })
  await capture('authentication-settings')
  await page.setViewportSize({
    width: 1440,
    height: 1300
  })

  for (const [id, name] of Object.entries(names)) {
    const row = page.getByRole('row').filter({ has: page.getByText(name, { exact: true }) })
    await row.getByText(name, { exact: true }).click()
    const editor = page.getByRole('dialog', {
      name: 'Edit sign-in provider',
      exact: true
    })
    await editor.waitFor()
    await capture('authentication-' + id, editor)

    if (id === 'oidc') {
      await editor
        .getByRole('button', {
          name: 'Identity claims',
          exact: true
        })
        .click()
      await editor
        .getByRole('textbox', {
          name: 'Email claim',
          exact: true
        })
        .scrollIntoViewIfNeeded()
      await capture('authentication-oidc-claims', editor)
    }

    if (id === 'saml') {
      await editor
        .getByRole('switch', {
          name: 'Sign authentication requests',
          exact: true
        })
        .click()
      const key = editor.getByRole('textbox', {
        name: 'Service provider private key',
        exact: true
      })
      await key.scrollIntoViewIfNeeded()
      assert.equal(await key.inputValue(), '')
      await capture('authentication-saml-signing', editor)
    }

    await editor
      .getByRole('button', {
        name: 'Cancel',
        exact: true
      })
      .click()
    await editor.waitFor({ state: 'hidden' })
  }

  assert.deepEqual(issues, [])
  await context.close()
} finally {
  await browser.close()
}
