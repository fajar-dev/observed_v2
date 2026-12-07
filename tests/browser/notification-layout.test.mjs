import { fulfillApi } from './support/api-fixture.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { baseUrl, launchOptions } from './environment.mjs'

test('notification inbox delivers event history without read controls or mobile overflow', async () => {
  const browser = await chromium.launch(launchOptions)

  try {
    for (const width of [1440, 390, 320]) {
      const context = await browser.newContext({
        viewport: {
          width,
          height: 900
        }
      })
      const items = ['recovered', 'firing'].map((state, index) => ({
        id: crypto.randomUUID(),
        sequence: String(index + 1),
        alertRuleId: crypto.randomUUID(),
        alertName: index
          ? 'Long metric alert name for service expansion joint monitoring'
          : 'Queue depth',
        sourceName: 'Building metrics / a long measurement source',
        state,
        value: index ? null : 0.018583,
        threshold: 0.03,
        operator: 'gt',
        summary:
          'A longer operator summary that should wrap cleanly and remain compact in the notification list. '.repeat(
            4
          ),
        occurredAt: '2026-11-25T03:00:43Z'
      }))
      const account = {
        id: crypto.randomUUID(),
        name: 'Analyst',
        email: 'analyst@example.test',
        role: 'admin',
        enabled: true,
        realtimeAlertToasts: false
      }
      let available = true
      let cursor = '2'
      const snapshot = () => ({
        items: available ? items : [],
        events: [],
        cursor
      })
      const notificationRequests = []
      await context.route('**/api/**', (route) => {
        const path = new URL(route.request().url()).pathname
          .replace('/api/', '')
          .replace(/^(data-sources|dashboard-folders)\/options$/, '$1')

        if (path.startsWith('notifications')) {
          notificationRequests.push(route.request().method())
        }

        if (path === 'auth/time-zone') {
          return fulfillApi(route, { json: { timeZone: 'Asia/Jakarta' } })
        }

        if (path === 'auth/session') {
          return fulfillApi(route, {
            json: {
              user: account,
              canRefresh: false
            }
          })
        }

        if (path === 'auth/config') {
          return fulfillApi(route, {
            json: {
              setupRequired: false,
              providers: []
            }
          })
        }

        if (path === 'auth/sign-in') {
          return fulfillApi(route, { json: { user: account } })
        }

        if (path === 'auth/sign-out') {
          return fulfillApi(route, { json: {} })
        }

        if (path === 'notifications') {
          return fulfillApi(route, {
            json: new URL(route.request().url()).searchParams.has('history')
              ? {
                  items: available ? items : [],
                  nextBefore: null
                }
              : snapshot()
          })
        }

        if (path === 'notifications/stream') {
          return fulfillApi(route, {
            contentType: 'text/event-stream',
            body: 'event: notifications\ndata: ' + JSON.stringify(snapshot()) + '\n\n'
          })
        }

        return fulfillApi(route, { json: [] })
      })
      const page = await context.newPage()
      const errors = []
      page.on('pageerror', error => errors.push(error.message))
      await page.goto(baseUrl + '/profile')
      const indicator = page.getByText('Notifications available', { exact: true })
      await indicator.waitFor({ state: 'attached' })
      await page.screenshot({ path: '/tmp/observed-notification-indicator-' + width + '.png' })
      await page
        .getByRole('button', {
          name: 'Notifications',
          exact: true
        })
        .click()
      await indicator.waitFor({ state: 'detached' })
      const panel = page.getByRole('region', { name: 'Alert notifications' })
      await panel.getByText('Queue depth', { exact: true }).waitFor()
      assert.equal(await panel.locator('li').count(), 2)
      assert.ok(
        (await panel.getByRole('listitem').first().innerText()).includes(items[1].alertName),
        'Newest notification appears first'
      )
      assert.equal(await panel.getByText('Current value 0.018583', { exact: true }).count(), 1)
      assert.equal(await panel.locator('dl, [data-slot=badge]').count(), 0)
      const bounds = await panel.evaluate(element => ({
        width: element.clientWidth,
        scroll: element.scrollWidth,
        right: element.getBoundingClientRect().right
      }))
      assert.ok(bounds.scroll <= bounds.width + 1 && bounds.right <= width, JSON.stringify(bounds))
      assert.equal(await panel.getByRole('button', { name: /mark.*read/i }).count(), 0)
      assert.equal(await panel.locator('time').count(), 2)
      await page.screenshot({ path: '/tmp/observed-inbox-layout-' + width + '.png' })
      await page.keyboard.press('Escape')
      await page
        .getByRole('button', {
          name: 'Notifications',
          exact: true
        })
        .click()
      await panel.getByText('Queue depth', { exact: true }).waitFor()
      assert.equal(await panel.getByRole('listitem').count(), 2)
      await indicator.waitFor({ state: 'detached' })
      await page.keyboard.press('Escape')
      await page
        .getByRole('link', {
          name: 'Overview',
          exact: true
        })
        .first()
        .click()
      await page.getByRole('heading', { name: /Welcome back/ }).waitFor()
      assert.equal(await indicator.count(), 0, 'Navigation preserves dismissal')
      await page.waitForResponse(
        response => new URL(response.url()).pathname === '/api/notifications'
      )
      assert.equal(await indicator.count(), 0, 'Repeated snapshots do not restore the dot')
      cursor = '3'
      items.push({
        ...items[0],
        id: crypto.randomUUID(),
        sequence: cursor,
        alertName: 'New event'
      })
      await indicator.waitFor({
        state: 'attached',
        timeout: 10000
      })
      await page
        .getByRole('button', {
          name: 'Notifications',
          exact: true
        })
        .click()
      await indicator.waitFor({ state: 'detached' })
      await panel.getByText('New event', { exact: true }).waitFor()
      assert.ok(
        (await panel.getByRole('listitem').first().innerText()).includes('New event'),
        'Realtime notification is first'
      )
      cursor = '4'
      items.push({
        ...items[0],
        id: crypto.randomUUID(),
        sequence: cursor,
        alertName: 'Newest event'
      })
      await panel.getByText('Newest event', { exact: true }).waitFor()
      await indicator.waitFor({ state: 'attached' })
      assert.ok(
        (await panel.getByRole('listitem').first().innerText()).includes('Newest event'),
        'Realtime events move to the top while the inbox is open'
      )
      await page
        .getByRole('button', {
          name: 'Notifications',
          exact: true
        })
        .click()
      await indicator.waitFor({ state: 'detached' })
      await page.reload()
      await indicator.waitFor({ state: 'attached' })
      await page
        .getByRole('button', {
          name: 'Notifications',
          exact: true
        })
        .click()
      await indicator.waitFor({ state: 'detached' })
      await page.keyboard.press('Escape')

      if (width === 1440) {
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
        await page.getByRole('textbox', { name: /^Email/ }).fill(account.email)
        await page.getByLabel(/^Password/).fill('synthetic-test-password')
        await page
          .getByRole('button', {
            name: 'Sign in',
            exact: true
          })
          .click()
        await indicator.waitFor({ state: 'attached' })
      }

      available = false
      await page.reload()
      await page
        .getByRole('button', {
          name: 'Notifications',
          exact: true
        })
        .click()
      await page.getByText('No sensor monitoring notifications yet.', { exact: true }).waitFor()
      assert.equal(await indicator.count(), 0, 'Empty inbox never displays a dot')
      assert.ok(notificationRequests.length > 0)
      assert.ok(notificationRequests.every(method => method === 'GET'))
      assert.deepEqual(errors, [])
      await context.close()
    }
  } finally {
    await browser.close()
  }
})
