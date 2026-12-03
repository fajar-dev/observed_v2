import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { chromium } from 'playwright-core'
import { baseUrl, launchOptions } from './environment.mjs'
import { state } from './fixtures.mjs'

test('sidebar highlights the dashboard parent for detail, new, filtered and kiosk-exit routes', async () => {
  const browser = await chromium.launch(launchOptions)

  try {
    const context = await browser.newContext({
      viewport: {
        width: 1440,
        height: 1000
      }
    })
    await context.route('**/api/observe/**', (route) => {
      const path = new URL(route.request().url()).pathname.replace('/api/observe/', '')

      if (path === 'auth/time-zone') {
        return route.fulfill({ json: { timeZone: 'UTC' } })
      }

      if (path === 'auth/session') {
        return route.fulfill({
          json: {
            user: {
              id: randomUUID(),
              name: 'Admin',
              email: 'admin@example.test',
              role: 'admin',
              enabled: true,
              hasPassword: true
            },
            canRefresh: false
          }
        })
      }

      if (path === 'auth/config') {
        return route.fulfill({
          json: {
            setupRequired: false,
            providers: []
          }
        })
      }

      if (path === 'data-sources') {
        return route.fulfill({ json: [state.source] })
      }

      if (path === 'dashboards') {
        return route.fulfill({ json: [state.dashboard] })
      }

      if (path === 'dashboards/' + state.dashboard.id) {
        return route.fulfill({ json: state.dashboard })
      }

      if (path === 'variables/resolve') {
        return route.fulfill({
          json: {
            variables: [],
            values: {},
            selections: {},
            errors: {}
          }
        })
      }

      if (path === 'queries') {
        return route.fulfill({
          json: {
            columns: ['_time', '_value'],
            rows: [
              {
                _time: new Date().toISOString(),
                _value: 42
              }
            ],
            duration: 1,
            truncated: false
          }
        })
      }

      return route.fulfill({ json: [] })
    })
    const page = await context.newPage()
    const issues = []
    page.on('pageerror', error => issues.push(error.message))
    page.on('console', (message) => {
      if (['warning', 'error'].includes(message.type())) {
        issues.push(message.text())
      }
    })
    await page.goto(baseUrl + '/')
    const docs = page.getByRole('link', {
      name: 'Documentation',
      exact: true
    })
    await docs.waitFor()
    assert.equal(await docs.getAttribute('href'), '/docs')
    assert.equal(await docs.getAttribute('target'), '_blank')
    const [documentationPage] = await Promise.all([page.waitForEvent('popup'), docs.click()])
    await documentationPage
      .getByRole('heading', {
        name: 'Observed documentation',
        exact: true
      })
      .waitFor()
    assert.equal(new URL(page.url()).pathname, '/')
    await documentationPage.close()

    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({
        width,
        height: 1000
      })
      const bounds = await docs.boundingBox()
      const appearance = await page
        .getByRole('button', {
          name: 'Change appearance',
          exact: true
        })
        .boundingBox()
      const notification = await page
        .getByRole('button', {
          name: 'Notifications',
          exact: true
        })
        .boundingBox()
      assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width)
      assert.ok(Math.abs(bounds.width - bounds.height) <= 1)
      assert.ok(Math.abs(bounds.height - appearance.height) <= 1)
      assert.ok(Math.abs(bounds.height - notification.height) <= 1)
      assert.equal(await page.getByRole('navigation', { name: 'Breadcrumb' }).isVisible(), true)
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await page.screenshot({ path: '/tmp/observed-header-docs-' + width + '.png' })
    }

    await page.setViewportSize({
      width: 1440,
      height: 1000
    })
    const savedSidebar = page.locator('[id$="-sidebar-observe-navigation"]')
    await savedSidebar
      .getByRole('button', {
        name: 'Expand sidebar',
        exact: true
      })
      .waitFor()
    assert.equal(await savedSidebar.getAttribute('data-collapsed'), 'true')
    await savedSidebar
      .getByRole('button', {
        name: 'Expand sidebar',
        exact: true
      })
      .click()
    await savedSidebar
      .getByRole('button', {
        name: 'Collapse sidebar',
        exact: true
      })
      .waitFor()
    await context.clearCookies()
    await page.reload()
    await savedSidebar
      .getByRole('button', {
        name: 'Collapse sidebar',
        exact: true
      })
      .waitFor()
    assert.equal(await savedSidebar.getAttribute('data-collapsed'), 'false')
    await savedSidebar
      .getByRole('button', {
        name: 'Collapse sidebar',
        exact: true
      })
      .click()
    await page.reload()
    await savedSidebar
      .getByRole('button', {
        name: 'Expand sidebar',
        exact: true
      })
      .waitFor()
    assert.equal(await savedSidebar.getAttribute('data-collapsed'), 'true')

    const cases = [
      ['/', '/'],
      ['/dashboards', '/dashboards'],
      ['/dashboards/' + state.dashboard.id, '/dashboards'],
      ['/dashboards/' + state.dashboard.id + '?range=30m', '/dashboards'],
      ['/dashboards/new', '/dashboards'],
      ['/alerts', '/alerts'],
      ['/configuration?section=smtp-accounts', '/configuration'],
      ['/users', '/users'],
      ['/profile', null]
    ]

    for (const [path, active] of cases) {
      await page.goto(baseUrl + path, { waitUntil: 'load' })
      const sidebar = page.locator('[id$="-sidebar-observe-navigation"]')
      await sidebar.waitFor()
      const current = await sidebar
        .locator('a[aria-current="page"]')
        .evaluateAll(links => links.map(link => link.getAttribute('href')))
      assert.deepEqual(current, active ? [active] : [], path)
    }

    await page.goto(baseUrl + '/dashboards/' + state.dashboard.id + '?kiosk=1', {
      waitUntil: 'load'
    })
    await page
      .getByRole('button', {
        name: 'Exit kiosk',
        exact: true
      })
      .click()
    await page
      .locator('[id$="-sidebar-observe-navigation"] a[href="/dashboards"][aria-current="page"]')
      .waitFor()
    await page.locator('[id$="-sidebar-observe-navigation"] a[href="/alerts"]').click()
    await page
      .locator('[id$="-sidebar-observe-navigation"] a[href="/alerts"][aria-current="page"]')
      .waitFor()
    assert.equal(
      await page
        .locator('[id$="-sidebar-observe-navigation"] a[href="/dashboards"]')
        .getAttribute('aria-current'),
      null
    )
    await page.setViewportSize({
      width: 390,
      height: 844
    })
    await page.goto(baseUrl + '/dashboards/' + state.dashboard.id, { waitUntil: 'load' })
    const mobileNavigation = page.getByRole('navigation', { name: 'Mobile navigation' })
    await mobileNavigation.locator('a[href="/dashboards"][aria-current="page"]').waitFor()
    assert.equal(await mobileNavigation.locator('a[aria-current="page"]').count(), 1)
    await mobileNavigation.locator('a[href="/alerts"]').click()
    await page.waitForURL(url => url.pathname === '/alerts')
    await mobileNavigation.locator('a[href="/alerts"][aria-current="page"]').waitFor()
    assert.equal(
      await mobileNavigation.locator('a[href="/dashboards"]').getAttribute('aria-current'),
      null
    )
    assert.deepEqual(issues, [])
  } finally {
    await browser.close()
  }
})
