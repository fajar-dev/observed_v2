import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { baseUrl, launchOptions } from './environment.mjs'

test('classic inbox preserves notification content and read actions without mobile overflow', async () => {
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
        occurredAt: '2026-11-25T03:00:43Z',
        readAt: null
      }))
      const snapshot = () => ({
        items,
        events: [],
        unread: items.filter(item => !item.readAt).length,
        cursor: '2'
      })
      await context.route('**/api/observe/**', (route) => {
        const path = new URL(route.request().url()).pathname.replace('/api/observe/', '')

        if (path === 'auth/time-zone') {
          return route.fulfill({ json: { timeZone: 'Asia/Jakarta' } })
        }

        if (path === 'auth/session') {
          return route.fulfill({
            json: {
              user: {
                id: crypto.randomUUID(),
                name: 'Analyst',
                email: 'analyst@example.test',
                role: 'admin',
                enabled: true,
                realtimeAlertToasts: false
              },
              canRefresh: false
            }
          })
        }

        if (path === 'notifications/read') {
          const { id } = route.request().postDataJSON()
          items.forEach((item) => {
            if (!id || item.id === id) {
              item.readAt = new Date().toISOString()
            }
          })

          return route.fulfill({ json: {} })
        }

        if (path === 'notifications') {
          return route.fulfill({ json: snapshot() })
        }

        if (path === 'notifications/stream') {
          return route.fulfill({
            contentType: 'text/event-stream',
            body: 'event: notifications\ndata: ' + JSON.stringify(snapshot()) + '\n\n'
          })
        }

        return route.fulfill({ json: [] })
      })
      const page = await context.newPage()
      const errors = []
      page.on('pageerror', error => errors.push(error.message))
      await page.goto(baseUrl + '/profile')
      await page
        .getByRole('button', {
          name: 'Notifications',
          exact: true
        })
        .click()
      const panel = page.getByRole('region', { name: 'Alert notifications' })
      await panel.getByText('Queue depth', { exact: true }).waitFor()
      assert.equal(await panel.locator('li').count(), 2)
      assert.equal(await panel.getByText('Current value 0.018583', { exact: true }).count(), 1)
      assert.equal(await panel.locator('dl, [data-slot=badge]').count(), 0)
      const bounds = await panel.evaluate(element => ({
        width: element.clientWidth,
        scroll: element.scrollWidth,
        right: element.getBoundingClientRect().right
      }))
      assert.ok(bounds.scroll <= bounds.width + 1 && bounds.right <= width, JSON.stringify(bounds))
      const first = panel.getByRole('listitem').first()
      await page.screenshot({ path: '/tmp/observed-inbox-layout-' + width + '.png' })
      await first
        .getByRole('button', {
          name: 'Mark as read',
          exact: true
        })
        .click()
      await first
        .getByRole('button', {
          name: 'Mark as read',
          exact: true
        })
        .waitFor({ state: 'hidden' })
      await panel
        .getByRole('button', {
          name: 'Mark all read',
          exact: true
        })
        .click()
      await panel
        .getByRole('button', {
          name: 'Mark as read',
          exact: true
        })
        .waitFor({ state: 'hidden' })
      assert.deepEqual(errors, [])
      await context.close()
    }
  } finally {
    await browser.close()
  }
})
