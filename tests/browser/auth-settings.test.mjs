import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { launchOptions, baseUrl } from './environment.mjs'
import { fixture } from './support/panel-editor.mjs'
import { fulfillApi } from './support/api-fixture.mjs'
import { state } from './fixtures.mjs'

const settings = {
  clientId: 'synthetic-client',
  tenantId: 'b44ecc27-1fca-4e9d-8b3e-cb560280696e',
  issuer: 'https://identity.example.test',
  scope: 'openid profile email',
  tokenEndpointAuthMethod: 'client_secret_post',
  emailClaim: 'email',
  nameClaim: 'name',
  emailVerifiedClaim: 'email_verified',
  requireVerifiedEmail: true,
  idpEntityId: 'https://identity.example.test/entity',
  entryPoint: 'https://identity.example.test/saml',
  idpCert: '',
  spEntityId: 'https://observed.example.test/sp',
  signRequests: false,
  signingCert: ''
}

test(
  'Auth settings edits exactly four providers with concise forms, generated callback subtitles and protected secret inputs',
  { timeout: 120000 },
  async () => {
    const browser = await chromium.launch(launchOptions)
    const records = ['google', 'microsoft', 'oidc', 'saml'].map(kind => ({
      id: kind,
      kind,
      name:
        kind === 'google'
          ? 'Google'
          : kind === 'microsoft'
            ? 'Microsoft'
            : kind === 'oidc'
              ? 'Company OIDC'
              : 'Company SAML',
      enabled: kind === 'google',
      allowSignup: false,
      revision: '73c7164c-ac3b-4077-a482-d888c479cb5f',
      updatedAt: '2026-01-01T00:00:00Z',
      callbackUrl: `https://observed.example.test/api/auth/sso/${kind}/callback`,
      settings: { ...settings },
      hasClientSecret: kind !== 'saml',
      hasPrivateKey: false,
      ...(kind === 'saml'
        ? { metadataUrl: 'https://observed.example.test/api/auth/sso/saml/metadata' }
        : {})
    }))
    const requests = []

    try {
      const app = await fixture(browser, structuredClone(state.dashboard))
      const { page } = app
      await page.route('**/api/auth-providers**', async (route) => {
        const url = new URL(route.request().url())
        const id = url.pathname.split('/')[3]
        requests.push({
          method: route.request().method(),
          id,
          query: Object.fromEntries(url.searchParams)
        })

        if (id) {
          const record = records.find(provider => provider.id === id)

          if (route.request().method() === 'PUT') {
            const body = route.request().postDataJSON()
            assert.equal(body.settings.publicUrl, undefined)
            record.name = body.name
            record.enabled = body.enabled
            record.settings = { ...body.settings }
            delete record.settings.clientSecret
            delete record.settings.privateKey
            record.hasClientSecret = !!body.settings.clientSecret || record.hasClientSecret
          }

          return fulfillApi(route, { json: record })
        }

        const filtered = records.filter(record =>
          record.name.toLowerCase().includes((url.searchParams.get('q') ?? '').toLowerCase())
        )

        return fulfillApi(route, {
          json: {
            items: filtered.map(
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
              total: filtered.length,
              totalPages: 1
            }
          }
        })
      })
      await page.goto(baseUrl + '/settings?section=auth')
      await page
        .getByText('https://observed.example.test/api/auth/sso/google/callback', { exact: true })
        .waitFor()
      assert.equal(
        await page
          .getByText('Manage Google, Microsoft and custom SSO providers.', { exact: false })
          .count(),
        0
      )
      assert.equal(
        await page
          .getByRole('button', {
            name: 'Add SSO provider',
            exact: true
          })
          .count(),
        0
      )
      const row = name =>
        page.getByRole('row').filter({ has: page.getByText(name, { exact: true }) })
      await row('Microsoft').getByText('Microsoft', { exact: true }).click()
      const editor = page.getByRole('dialog', {
        name: 'Edit sign-in provider',
        exact: true
      })
      await editor.waitFor()
      assert.equal(await editor.getByText('Provider type', { exact: true }).count(), 0)
      assert.equal(await editor.getByText('Public application URL', { exact: true }).count(), 0)
      assert.equal(
        await editor
          .getByText('Show this provider on sign-in and allow linked accounts to authenticate.', {
            exact: true
          })
          .count(),
        0
      )
      assert.equal(await editor.getByLabel('Client secret', { exact: true }).inputValue(), '')
      await editor.getByLabel('Client secret', { exact: true }).fill('synthetic-rotated-secret')
      await editor
        .getByRole('button', {
          name: 'Save provider',
          exact: true
        })
        .click()
      await editor.waitFor({ state: 'hidden' })
      await row('Microsoft').getByText('Microsoft', { exact: true }).click()
      await editor.waitFor()
      assert.equal(await editor.getByLabel('Client secret', { exact: true }).inputValue(), '')
      await editor
        .getByRole('button', {
          name: 'Cancel',
          exact: true
        })
        .click()
      await editor.waitFor({ state: 'hidden' })
      await page.screenshot({
        path: '/tmp/observed-auth-settings.png',
        fullPage: false
      })

      for (const width of [1440, 390]) {
        await page.setViewportSize({
          width,
          height: 1000
        })
        await row('Company OIDC').getByText('Company OIDC', { exact: true }).click()
        await editor
          .getByRole('textbox', {
            name: 'Issuer URL',
            exact: true
          })
          .waitFor()
        assert.equal(await editor.getByText('Provider type', { exact: true }).count(), 0)
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
        await page.screenshot({ path: `/tmp/observed-auth-oidc-${width}.png` })
        await editor
          .getByRole('button', {
            name: 'Cancel',
            exact: true
          })
          .click()
        await editor.waitFor({ state: 'hidden' })
        await row('Company SAML').getByText('Company SAML', { exact: true }).click()
        await editor
          .getByRole('textbox', {
            name: 'Identity provider entity ID',
            exact: true
          })
          .waitFor()
        assert.equal(
          await editor
            .getByRole('textbox', {
              name: 'Client ID',
              exact: true
            })
            .count(),
          0
        )
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
        await editor
          .getByRole('button', {
            name: 'Cancel',
            exact: true
          })
          .click()
        await editor.waitFor({ state: 'hidden' })
      }

      await page
        .getByRole('textbox', {
          name: 'Search providers',
          exact: true
        })
        .fill('Microsoft')
      await page.waitForFunction(
        () => document.querySelector('tbody')?.querySelectorAll('tr').length === 1
      )
      assert.ok(
        requests.some(request => request.query.q === 'Microsoft' && request.query.limit === '10')
      )
      assert.ok(requests.some(request => request.method === 'PUT' && request.id === 'microsoft'))
      assert.deepEqual(app.issues, [])
    } finally {
      await browser.close()
    }
  }
)
