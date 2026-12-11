import { fulfillApi } from './support/api-fixture.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { baseUrl, launchOptions } from './environment.mjs'

test(
  'rewritten auth forms preserve setup, remembered sign-in, cancellation and both MFA entry modes',
  { timeout: 90000 },
  async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      const context = await browser.newContext({
        viewport: {
          width: 1440,
          height: 900
        }
      })
      const account = {
        id: '22222222-2222-4222-8222-222222222222',
        name: 'Auth administrator',
        email: 'auth@example.test',
        role: 'admin',
        enabled: true,
        hasPassword: true,
        mfaEnabled: true
      }
      let setupRequired = true
      let signedIn = false
      let rejectSignOut = false
      const requests = []
      const challengeToken = 'A'.repeat(64)
      await context.route('**/api/**', (route) => {
        const path = new URL(route.request().url()).pathname
          .replace('/api/', '')
          .replace(/^(data-sources|dashboard-folders)\/options$/, '$1')

        if (path === 'auth/time-zone') {
          return fulfillApi(route, { json: { timeZone: 'UTC' } })
        }

        if (path === 'auth/config') {
          return fulfillApi(route, {
            json: {
              setupRequired,
              providers: setupRequired
                ? []
                : [
                    {
                      id: 'google',
                      name: 'Google',
                      kind: 'google'
                    },
                    {
                      id: 'microsoft',
                      name: 'Microsoft',
                      kind: 'microsoft'
                    }
                  ]
            }
          })
        }

        if (path === 'auth/session') {
          return fulfillApi(route, {
            json: {
              user: signedIn ? account : null,
              canRefresh: false
            }
          })
        }

        if (['auth/setup', 'auth/sign-in', 'auth/mfa/verify'].includes(path)) {
          const body = route.request().postDataJSON()
          requests.push({
            path,
            body
          })

          if (path === 'auth/sign-in') {
            return fulfillApi(route, {
              json: {
                mfaRequired: true,
                challengeToken,
                expiresIn: 300
              }
            })
          }

          setupRequired = false
          signedIn = true

          return fulfillApi(route, { json: { user: account } })
        }

        if (path === 'auth/sign-out') {
          if (rejectSignOut) {
            rejectSignOut = false

            return fulfillApi(route, {
              status: 503,
              json: { statusMessage: 'Synthetic sign-out outage' }
            })
          }

          signedIn = false

          return fulfillApi(route, { json: {} })
        }

        if (path === 'notifications') {
          return fulfillApi(route, {
            json: {
              items: [],
              cursor: '0'
            }
          })
        }

        return fulfillApi(route, { json: [] })
      })
      const page = await context.newPage()
      const errors = []
      page.on('pageerror', error => errors.push(error.message))
      const signOut = async () => {
        await page
          .getByRole('button', {
            name: 'Account menu',
            exact: true
          })
          .click()
        await page
          .getByRole('menuitem', {
            name: 'Sign out',
            exact: true
          })
          .click()
        await page
          .getByRole('heading', {
            name: 'Welcome back.',
            exact: true
          })
          .waitFor()
      }

      const signIn = async () => {
        await page.getByLabel('Email', { exact: true }).fill(account.email)
        await page.getByLabel('Password', { exact: true }).fill('synthetic-auth-password')
        await page
          .getByRole('button', {
            name: 'Sign in',
            exact: true
          })
          .click()
        await page
          .getByRole('heading', {
            name: 'Verify your sign-in',
            exact: true
          })
          .waitFor()
      }

      await page.goto(baseUrl + '/sign-in')
      await page.getByLabel('Name', { exact: true }).fill(account.name)
      await page.getByLabel('Email', { exact: true }).fill(account.email)
      await page.getByLabel('Password', { exact: true }).fill('synthetic-auth-password')
      await page
        .getByRole('button', {
          name: 'Create administrator',
          exact: true
        })
        .click()
      await page.waitForURL(url => url.pathname === '/')
      assert.deepEqual(requests[0], {
        path: 'auth/setup',
        body: {
          name: account.name,
          email: account.email,
          password: 'synthetic-auth-password'
        }
      })
      rejectSignOut = true
      await page
        .getByRole('button', {
          name: 'Account menu',
          exact: true
        })
        .click()
      await page
        .getByRole('menuitem', {
          name: 'Sign out',
          exact: true
        })
        .click()
      await page.getByText('Sign out failed', { exact: true }).waitFor()
      assert.equal(signedIn, true)
      assert.equal(new URL(page.url()).pathname, '/')
      await signOut()
      assert.equal(
        await page
          .getByRole('link', {
            name: 'Continue with Google',
            exact: true
          })
          .getAttribute('href'),
        '/api/auth/sso/google'
      )
      await page
        .getByRole('checkbox', {
          name: 'Remember me',
          exact: true
        })
        .check()
      await signIn()
      assert.equal(signedIn, false)
      assert.equal(requests.at(-1).body.rememberMe, true)
      await page
        .getByRole('button', {
          name: 'Use a recovery code',
          exact: true
        })
        .click()
      await page.getByLabel('Recovery code', { exact: true }).fill('abcde-12345-abcde-12345')
      await page
        .getByRole('button', {
          name: 'Verify and sign in',
          exact: true
        })
        .click()
      await page.waitForURL(url => url.pathname === '/')
      assert.deepEqual(requests.at(-1), {
        path: 'auth/mfa/verify',
        body: {
          challengeToken,
          code: 'abcde-12345-abcde-12345'
        }
      })
      await signOut()
      await signIn()
      await page
        .getByRole('button', {
          name: 'Back to sign in',
          exact: true
        })
        .click()
      assert.equal(await page.getByLabel('Password', { exact: true }).inputValue(), '')
      await signIn()
      const digits = page
        .getByRole('group', {
          name: 'Authenticator code',
          exact: true
        })
        .locator('input[data-slot="base"]')
      assert.equal(await digits.count(), 6)

      for (let index = 0; index < 6; index++) {
        await digits.nth(index).fill(String(index + 1))
      }

      await page
        .getByRole('button', {
          name: 'Verify and sign in',
          exact: true
        })
        .click()
      await page.waitForURL(url => url.pathname === '/')
      assert.equal(requests.at(-1).body.code, '123456')
      assert.deepEqual(errors, [])
    } finally {
      await browser.close()
    }
  }
)
