import { fulfillApi } from './support/api-fixture.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { chromium } from 'playwright-core'
import { baseUrl, launchOptions } from './environment.mjs'

test(
  'profile alert pop-ups include sound, persist, and never replay old alerts',
  { timeout: 90000 },
  async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      let user = {
        id: randomUUID(),
        name: 'Dashboard analyst',
        email: 'analyst@example.test',
        role: 'admin',
        enabled: true,
        hasPassword: false,
        realtimeAlertToasts: true
      }
      let failSave = false
      const events = []
      const context = await browser.newContext({
        viewport: {
          width: 1440,
          height: 1000
        }
      })
      await context.route('**/api/**', async (route) => {
        const request = route.request()
        const url = new URL(request.url())
        const path = url.pathname
          .replace('/api/', '')
          .replace(/^(data-sources|dashboard-folders)\/options$/, '$1')

        if (path === 'auth/notification-preferences') {
          if (failSave) {
            return fulfillApi(route, {
              status: 503,
              json: { statusMessage: 'Unable to save notification preferences' }
            })
          }

          user = {
            ...user,
            ...request.postDataJSON()
          }

          return fulfillApi(route, { json: user })
        }

        if (path === 'auth/profile') {
          user = {
            ...user,
            name: request.postDataJSON().name
          }

          return fulfillApi(route, { json: user })
        }

        const after = url.searchParams.get('after')
        const snapshot = {
          items: [...events].reverse(),
          cursor: String(events.length),
          events: after === null ? [] : events.filter(item => BigInt(item.sequence) > BigInt(after))
        }

        if (path === 'notifications/stream') {
          return fulfillApi(route, {
            contentType: 'text/event-stream',
            body: 'event: notifications\ndata: ' + JSON.stringify(snapshot) + '\n\n'
          })
        }

        const records = {
          'auth/session': {
            user,
            canRefresh: false
          },
          'auth/config': {
            providers: [],
            setupRequired: false
          },
          'auth/providers': [],
          'auth/sessions': [],
          'notifications': snapshot
        }

        return fulfillApi(route, {
          json: records[path === 'alert-hooks' ? 'alert-hooks/options' : path] ?? []
        })
      })
      await context.addInitScript(() => {
        const NativeAudioContext = window.AudioContext
        window.notificationSoundTest = {
          starts: 0,
          contexts: 0
        }
        window.AudioContext = class extends NativeAudioContext {
          constructor(...args) {
            super(...args)
            window.notificationSoundTest.contexts++
          }

          createOscillator() {
            const node = super.createOscillator()
            const start = node.start.bind(node)
            node.start = (...args) => {
              window.notificationSoundTest.starts++

              return start(...args)
            }

            return node
          }
        }
      })
      const page = await context.newPage()
      const errors = []
      page.on('pageerror', error => errors.push(error.message))
      page.on('console', (message) => {
        // This flow deliberately returns one 503 to verify failed preference saves.
        if (
          failSave
          && message.type() === 'error'
          && message.text()
          === 'Failed to load resource: the server responded with a status of 503 (Service Unavailable)'
        ) {
          return
        }

        if (['warning', 'error'].includes(message.type())) {
          errors.push(message.text())
        }
      })
      const popups = () =>
        page.getByRole('switch', {
          name: 'Alert pop-ups',
          exact: true
        })
      const title = text => page.locator('[data-slot="title"]').filter({ hasText: text })
      const event = (name, state = 'firing') =>
        events.push({
          id: randomUUID(),
          sequence: String(events.length + 1),
          alertRuleId: randomUUID(),
          alertName: name,
          sourceName: 'Service metrics',
          state,
          value: 0.7,
          threshold: 0.5,
          operator: 'gt',
          occurredAt: new Date().toISOString()
        })
      event('Historical reading')
      await page.goto(baseUrl + '/profile')
      await popups().waitFor()
      assert.equal(await popups().getAttribute('aria-checked'), 'true')
      assert.equal(await page.evaluate(() => window.notificationSoundTest.contexts), 0)
      event('Initial instance latency')
      await title('Firing · Initial instance latency').waitFor({ timeout: 10000 })
      assert.equal(await page.evaluate(() => window.notificationSoundTest.starts), 0)
      await popups().click()
      await page.waitForFunction(
        () => document.querySelector('[role="switch"]')?.getAttribute('aria-checked') === 'false'
      )
      await title('Firing · Initial instance latency').waitFor({ state: 'hidden' })
      event('Muted request latency')
      await page
        .getByRole('button', {
          name: 'Notifications',
          exact: true
        })
        .click()
      await page.getByText('Muted request latency', { exact: true }).waitFor({ timeout: 10000 })
      assert.equal(await title('Firing · Muted request latency').count(), 0)
      assert.equal(await page.evaluate(() => window.notificationSoundTest.starts), 0)
      const menu = page.getByRole('region', { name: 'Alert notifications' })
      assert.equal(await menu.getByText('Initial instance latency', { exact: true }).count(), 1)
      await page.keyboard.press('Escape')
      await page.getByLabel('Name', { exact: true }).fill('Service analyst')
      await page
        .getByRole('button', {
          name: 'Save changes',
          exact: true
        })
        .click()
      await title('Profile saved').waitFor()
      await page.reload()
      await popups().waitFor()
      assert.equal(await popups().getAttribute('aria-checked'), 'false')
      assert.equal(await page.evaluate(() => window.notificationSoundTest.contexts), 0)
      await page.setViewportSize({
        width: 390,
        height: 844
      })
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
        true
      )
      failSave = true
      await popups().click()
      await title('Account action failed').waitFor()
      assert.equal(await popups().getAttribute('aria-checked'), 'false')
      failSave = false
      await popups().click()
      await page.waitForFunction(
        () => document.querySelector('[role="switch"]')?.getAttribute('aria-checked') === 'true'
      )
      assert.equal(await title('Firing · Muted request latency').count(), 0)
      assert.equal(await page.evaluate(() => window.notificationSoundTest.starts), 0)
      event('Instance latency recovered', 'recovered')
      await title('Recovered · Instance latency recovered').waitFor({ timeout: 10000 })
      await page.waitForFunction(() => window.notificationSoundTest.starts === 2)
      await page.waitForTimeout(1000)
      await page
        .getByRole('button', {
          name: 'Test sound',
          exact: true
        })
        .click()
      await page.waitForFunction(() => window.notificationSoundTest.starts === 4)
      assert.deepEqual(errors, [])
    } finally {
      await browser.close()
    }
  }
)
