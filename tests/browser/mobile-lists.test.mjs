import { fulfillApi } from './support/api-fixture.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { chromium } from 'playwright-core'
import { baseUrl, launchOptions } from './environment.mjs'
import { state } from './fixtures.mjs'

test('resource lists share pagination and mobile navigation, and the inbox loads older pages on scroll', async () => {
  const browser = await chromium.launch(launchOptions)

  try {
    const context = await browser.newContext({
      viewport: {
        width: 390,
        height: 844
      }
    })
    const user = {
      id: randomUUID(),
      name: 'Test Admin',
      email: 'test@example.test',
      role: 'admin',
      enabled: true,
      hasPassword: true,
      mfaEnabled: false,
      realtimeAlertToasts: false
    }
    const dashboards = Array.from({ length: 23 }, (_, index) => ({
      ...state.dashboard,
      id: randomUUID(),
      name: 'Dashboard ' + String(index + 1).padStart(2, '0')
    }))
    const sources = Array.from({ length: 23 }, (_, index) => ({
      ...state.source,
      id: index === 0 ? state.source.id : randomUUID(),
      name: 'Source ' + index
    }))
    const alerts = Array.from({ length: 23 }, (_, index) => ({
      ...state.alert,
      id: randomUUID(),
      name: 'Alert ' + index
    }))
    const accounts = Array.from({ length: 23 }, (_, index) => ({
      ...state.first,
      id: randomUUID(),
      name: 'SMTP ' + index
    }))
    const users = Array.from({ length: 23 }, (_, index) => ({
      ...user,
      id: randomUUID(),
      name: 'User ' + index
    }))
    const events = Array.from({ length: 65 }, (_, index) => ({
      id: randomUUID(),
      sequence: String(65 - index),
      alertRuleId: alerts[0].id,
      alertName: 'Event ' + (65 - index),
      sourceName: 'Test source',
      state: 'firing',
      value: 2,
      threshold: 1,
      operator: 'gt',
      occurredAt: new Date().toISOString()
    }))
    const cursors = []
    await context.route('**/api/**', (route) => {
      const url = new URL(route.request().url())
      const path = url.pathname
        .replace('/api/', '')
        .replace(/^(data-sources|dashboard-folders)\/options$/, '$1')
      const snapshot = {
        items: events.slice(0, 50),
        events: [],
        cursor: events[0].sequence
      }

      if (path === 'notifications/stream') {
        return fulfillApi(route, {
          contentType: 'text/event-stream',
          body: 'event: notifications\ndata: ' + JSON.stringify(snapshot) + '\n\n'
        })
      }

      if (path === 'notifications' && url.searchParams.has('history')) {
        const before = Number(url.searchParams.get('before') || 66)
        cursors.push(before)
        const remaining = events.filter(item => Number(item.sequence) < before)
        const items = remaining.slice(0, 25)

        return fulfillApi(route, {
          json: {
            items,
            nextBefore: remaining.length > 25 ? items.at(-1).sequence : null
          }
        })
      }

      const records = {
        'auth/time-zone': { timeZone: 'UTC' },
        'auth/session': {
          user,
          canRefresh: false
        },
        'auth/config': {
          setupRequired: false,
          providers: []
        },
        'dashboards': dashboards,
        'data-sources': sources,
        'alert-rules': alerts,
        'alert-hooks': accounts,
        'alert-hooks/options': accounts,
        'users': users,
        'dashboard-folders': [],
        'notifications': snapshot
      }

      return fulfillApi(route, { json: records[path] ?? [] })
    })
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', error => errors.push(error.message))

    for (const [path, search] of [
      ['/dashboards', 'Search dashboards'],
      ['/alerts', 'Search alert rules'],
      ['/configuration', 'Search data sources'],
      ['/configuration?section=alert-hooks', 'Search alert hooks'],
      ['/users', 'Search users']
    ]) {
      await page.goto(baseUrl + path)
      await page.getByPlaceholder(search, { exact: true }).waitFor()

      if (path === '/dashboards') {
        assert.equal(
          await page
            .getByRole('combobox', {
              name: 'Filter tag',
              exact: true
            })
            .count(),
          0
        )
        assert.equal(
          await page
            .getByRole('columnheader', {
              name: 'Tags',
              exact: true
            })
            .count(),
          0
        )
      }

      const pagination = page.getByRole('navigation', { name: 'List pagination' })
      await pagination.getByText('Showing 1–23 of 23 records', { exact: true }).waitFor()
      await pagination.getByRole('combobox', { name: 'Rows per page' }).click()
      await page
        .getByRole('option', {
          name: '10',
          exact: true
        })
        .click()
      await pagination.getByText('Showing 1–10 of 23 records', { exact: true }).waitFor()
      await pagination
        .getByRole('button', {
          name: 'Next page',
          exact: true
        })
        .click()
      await pagination.getByText('Showing 11–20 of 23 records', { exact: true }).waitFor()
      await page.getByPlaceholder(search, { exact: true }).fill('no matching resource')
      await pagination.waitFor({ state: 'hidden' })
      await page.getByPlaceholder(search, { exact: true }).fill('')
      await pagination.getByText('Showing 1–10 of 23 records', { exact: true }).waitFor()
      await pagination.getByRole('combobox', { name: 'Rows per page' }).click()
      await page
        .getByRole('option', {
          name: '25',
          exact: true
        })
        .click()
      await pagination.getByText('Showing 1–23 of 23 records', { exact: true }).waitFor()
      await pagination.getByRole('combobox', { name: 'Rows per page' }).click()
      await page
        .getByRole('option', {
          name: '10',
          exact: true
        })
        .click()
      await pagination.getByText('Showing 1–10 of 23 records', { exact: true }).waitFor()

      if (['/dashboards', '/alerts', '/users'].includes(path)) {
        assert.equal(
          await page.locator('table').evaluate(element => getComputedStyle(element).display),
          'table'
        )
        assert.equal(await page.locator('thead').isVisible(), true)
      }

      assert.equal(await page.getByRole('navigation', { name: 'Breadcrumb' }).isVisible(), true)
      const nav = page.getByRole('navigation', { name: 'Mobile navigation' })
      assert.equal(await nav.isVisible(), true)
      const bounds = await nav.boundingBox()
      assert.ok(bounds.y + bounds.height <= 845)
      assert.equal(await page.getByRole('button', { name: 'Appearance' }).isVisible(), true)
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        true,
        path
      )
      await pagination.screenshot({
        path: '/tmp/observed-pagination-' + search.replaceAll(' ', '-').toLowerCase() + '.png'
      })
      await page.locator('#application-main').evaluate((element) => {
        element.scrollTop = 0
      })
      await page.screenshot({
        path: '/tmp/observed-mobile-' + search.replaceAll(' ', '-').toLowerCase() + '.png',
        fullPage: true
      })

      for (const width of [320, 768]) {
        await page.setViewportSize({
          width,
          height: 844
        })
        assert.equal(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          true,
          path + ' at ' + width
        )
      }

      await page.setViewportSize({
        width: 390,
        height: 844
      })
    }

    await page
      .getByRole('button', {
        name: 'Notifications',
        exact: true
      })
      .click()
    const inbox = page.getByRole('region', { name: 'Alert notifications' })
    await inbox.getByText('Event 65', { exact: true }).waitFor()

    for (const name of ['Event 40', 'Event 15', 'Event 1']) {
      await inbox.locator('[class*="overflow-y-auto"]').evaluate((element) => {
        element.scrollTop = element.scrollHeight
      })
      await inbox.getByText(name, { exact: true }).waitFor()
    }

    assert.deepEqual(cursors, [66, 41, 16])
    assert.equal(await inbox.locator('li').count(), 65)
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      true
    )
    events.unshift({
      ...events[0],
      id: randomUUID(),
      sequence: '66',
      alertName: 'Event 66'
    })
    await inbox.getByText('Event 66', { exact: true }).waitFor()
    assert.equal(await inbox.locator('li').count(), 66)
    assert.equal(await inbox.getByText('Event 1', { exact: true }).count(), 1)
    await page.screenshot({ path: '/tmp/observed-mobile-infinite-notifications.png' })
    await page.keyboard.press('Escape')
    await page.setViewportSize({
      width: 1440,
      height: 1000
    })
    assert.equal(
      await page.getByRole('navigation', { name: 'Mobile navigation' }).isVisible(),
      false
    )
    await page.goto(baseUrl + '/dashboards')
    await page
      .getByRole('navigation', { name: 'List pagination' })
      .getByText('Showing 1–23 of 23 records', { exact: true })
      .waitFor()
    await page.screenshot({ path: '/tmp/observed-desktop-paginated-dashboards.png' })
    await page
      .getByRole('navigation', { name: 'List pagination' })
      .screenshot({ path: '/tmp/observed-pagination-desktop.png' })
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})
