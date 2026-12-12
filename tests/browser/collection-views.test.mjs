import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { chromium } from 'playwright-core'
import { baseUrl, launchOptions } from './environment.mjs'
import { state } from './fixtures.mjs'
import { fulfillApi, fixturePage } from './support/api-fixture.mjs'

test(
  'Alerts, Users and every Settings collection share responsive list/grid views and hooks filter on the server',
  { timeout: 120000 },
  async () => {
    const browser = await chromium.launch(launchOptions)
    const user = {
      id: randomUUID(),
      name: 'Jordan Lee',
      email: 'jordan@example.test',
      role: 'admin',
      enabled: true,
      mfaEnabled: false
    }
    const hooks = Array.from({ length: 24 }, (_, index) =>
      index % 2
        ? {
            id: randomUUID(),
            name: `Telegram hook ${index}`,
            type: 'telegram',
            chatIds: ['-1001234567890'],
            hasSecret: true
          }
        : {
            ...state.first,
            id: randomUUID(),
            name: `Email hook ${index}`
          }
    )
    const provider = {
      id: 'google',
      kind: 'google',
      name: 'Google',
      enabled: true,
      allowSignup: false,
      callbackUrl: 'https://monitoring.example.test/api/auth/sso/google/callback'
    }
    const activity = {
      id: randomUUID(),
      actor: user,
      occurredAt: '2026-12-12T01:00:00Z',
      area: 'dashboard',
      action: 'update',
      outcome: 'success',
      method: 'PUT',
      route: '/api/dashboards/:id',
      status: 200,
      changes: []
    }
    const requests = []
    const errors = []

    try {
      const context = await browser.newContext()
      await context.route('**/api/**', (route) => {
        const url = new URL(route.request().url())
        const path = url.pathname.slice(5)

        if (path.startsWith('_nuxt_icon/')) {
          return route.continue()
        }

        if (path === 'auth/session') {
          return fulfillApi(route, {
            json: {
              user,
              canRefresh: false
            }
          })
        }

        if (path === 'auth/config') {
          return fulfillApi(route, {
            json: {
              company: 'Example Monitoring',
              setupRequired: false,
              providers: []
            }
          })
        }

        if (path === 'auth/time-zone') {
          return fulfillApi(route, { json: { timeZone: 'UTC' } })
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

        const records = {
          'users': [user],
          'data-sources': [state.source],
          'data-sources/options': [state.source],
          'alert-hooks': hooks,
          'alert-hooks/options': hooks,
          'alert-rules': [state.alert],
          'auth-providers': [provider],
          'activity-logs': [activity]
        }[path]

        if (records) {
          requests.push({
            path,
            params: Object.fromEntries(url.searchParams)
          })

          return fulfillApi(route, {
            json: ['auth-providers', 'activity-logs'].includes(path)
              ? fixturePage(path, records, url.searchParams)
              : records
          })
        }

        return fulfillApi(route, { json: [] })
      })
      const page = await context.newPage()
      page.on('pageerror', error => errors.push(error.message))
      page.on('console', (message) => {
        if (['warning', 'error'].includes(message.type())) {
          errors.push(message.text())
        }
      })

      for (const width of [1440, 390, 320]) {
        await page.setViewportSize({
          width,
          height: 1000
        })

        for (const path of [
          '/alerts',
          '/users',
          '/settings?section=data-sources',
          '/settings?section=alert-hooks',
          '/settings?section=auth',
          '/settings?section=activity-log'
        ]) {
          await page.goto(baseUrl + path)
          await page.getByRole('table').first().waitFor()
          const before = requests.length
          await page
            .getByRole('button', {
              name: 'Grid view',
              exact: true
            })
            .click()
          const grid = page.locator('[data-collection-grid]')
          await grid.waitFor()
          assert.equal(
            await page
              .getByRole('button', {
                name: 'Grid view',
                exact: true
              })
              .getAttribute('aria-pressed'),
            'true'
          )
          assert.ok((await grid.locator(':scope > div').count()) > 0)
          assert.equal(await page.getByRole('table').count(), 0)
          await grid.locator('button[aria-haspopup="menu"]').first().click()
          await page.getByRole('menu').waitFor()
          await page.keyboard.press('Escape')
          await page.getByRole('menu').waitFor({ state: 'hidden' })
          assert.ok(
            await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
            path + ' overflows at ' + width
          )

          if (width === 1440 || width === 320) {
            await page.screenshot({
              path: '/tmp/observed-collection-' + path.replace(/\W+/g, '-') + '-' + width + '.png'
            })
          }

          await page
            .getByRole('button', {
              name: 'List view',
              exact: true
            })
            .click()
          await page.getByRole('table').waitFor()
          assert.equal(requests.length, before, 'Changing presentation must not fetch another page')
        }
      }

      await page.goto(baseUrl + '/settings?section=alert-hooks')
      await page.getByRole('table').waitFor()
      await page
        .getByRole('button', {
          name: 'Next page',
          exact: true
        })
        .click()
      await page.getByText('Showing 11–20 of 24 records', { exact: true }).waitFor()

      for (const [label, type] of [
        ['Email', 'email'],
        ['Telegram', 'telegram'],
        ['All Hooks', undefined]
      ]) {
        await page
          .getByRole('combobox', {
            name: 'Filter hook type',
            exact: true
          })
          .click()
        const response = page.waitForResponse((response) => {
          const url = new URL(response.url())

          return (
            url.pathname === '/api/alert-hooks'
            && url.searchParams.get('page') === '1'
            && (url.searchParams.get('type') || undefined) === type
          )
        })
        await page
          .getByRole('option', {
            name: label,
            exact: true
          })
          .click()
        await response
        const latest = requests.filter(request => request.path === 'alert-hooks').at(-1)
        assert.equal(latest.params.type, type)
        assert.equal(latest.params.page, '1')
        await page
          .getByRole('button', {
            name: 'Grid view',
            exact: true
          })
          .click()
        await page.locator('[data-collection-grid]').waitFor()

        if (type) {
          assert.equal(
            await page
              .locator('[data-collection-grid]')
              .getByText(type === 'email' ? /Telegram hook/ : /Email hook/)
              .count(),
            0
          )
        }

        await page
          .getByRole('button', {
            name: 'List view',
            exact: true
          })
          .click()
      }

      assert.deepEqual(errors, [])
    } finally {
      await browser.close()
    }
  }
)
