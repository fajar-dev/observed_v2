import { fulfillApi } from './support/api-fixture.mjs'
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
    await context.route('**/api/**', (route) => {
      const path = new URL(route.request().url()).pathname
        .replace('/api/', '')
        .replace(/^(data-sources|dashboard-folders)\/options$/, '$1')

      if (path === 'auth/time-zone') {
        return fulfillApi(route, { json: { timeZone: 'UTC' } })
      }

      if (path === 'auth/session') {
        return fulfillApi(route, {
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
        return fulfillApi(route, {
          json: {
            company: 'Example Structural Monitoring Indonesia',
            setupRequired: false,
            providers: []
          }
        })
      }

      if (path === 'data-sources') {
        return fulfillApi(route, { json: [state.source] })
      }

      if (path === 'dashboards') {
        return fulfillApi(route, { json: [state.dashboard] })
      }

      if (path === 'dashboards/' + state.dashboard.id) {
        return fulfillApi(route, { json: state.dashboard })
      }

      if (path === 'variables/resolve') {
        return fulfillApi(route, {
          json: {
            variables: [],
            values: {},
            selections: {},
            errors: {}
          }
        })
      }

      if (path === 'queries') {
        return fulfillApi(route, {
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

      return fulfillApi(route, { json: [] })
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
      const applicationHeader = page.locator('[data-application-header]')
      assert.equal(
        await applicationHeader
          .getByRole('link', {
            name: 'Documentation',
            exact: true
          })
          .count(),
        0
      )
      assert.equal(
        await applicationHeader
          .getByRole('button', {
            name: 'Appearance',
            exact: true
          })
          .count(),
        0
      )
      const more = applicationHeader.getByRole('button', {
        name: 'More options',
        exact: true
      })
      assert.equal(await more.isVisible(), width < 1024)

      if (width < 1024) {
        await more.click()
        const docs = page.getByRole('menuitem', {
          name: 'Documentation',
          exact: true
        })
        assert.equal(await docs.getAttribute('href'), '/docs')
        assert.equal(await docs.getAttribute('target'), '_blank')
        const bounds = await docs.boundingBox()
        assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width)
        await page.keyboard.press('Escape')
      }

      const account = page.getByRole('button', {
        name: 'Account menu',
        exact: true
      })
      assert.equal((await account.innerText()).includes('admin@example.test'), false)
      await account.click()
      await page.getByRole('menu').getByText('admin@example.test', { exact: true }).waitFor()
      await page
        .getByRole('menuitem', {
          name: 'Profile',
          exact: true
        })
        .waitFor()
      await page.keyboard.press('Escape')
      await page
        .getByRole('menuitem', {
          name: 'Profile',
          exact: true
        })
        .waitFor({ state: 'hidden' })
      await page.getByRole('navigation', { name: 'Breadcrumb' }).waitFor({ state: 'visible' })

      if (width < 1024) {
        const frame = page.locator('[data-application-frame]')
        assert.equal(await frame.evaluate(el => getComputedStyle(el).borderRadius), '0px')
        const frameBounds = await frame.boundingBox()
        assert.equal(frameBounds.x, 0)
        assert.equal(frameBounds.width, width)
      }

      const footer = page.locator('[data-application-footer]')
      await footer.getByText('Example Structural Monitoring Indonesia', { exact: true }).waitFor()
      const provider = footer.getByRole('link', {
        name: 'AMTI',
        exact: true
      })
      assert.equal(await provider.getAttribute('href'), 'https://amti.co.id')
      assert.equal(await provider.getAttribute('target'), '_blank')
      assert.match(await provider.getAttribute('rel'), /noopener/)
      assert.equal(
        await footer
          .locator('p')
          .last()
          .evaluate(el => getComputedStyle(el).fontWeight),
        '600'
      )
      assert.notEqual(
        await provider.evaluate(el => getComputedStyle(el).color),
        await footer
          .locator('p')
          .last()
          .evaluate(el => getComputedStyle(el).color)
      )

      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await page.screenshot({ path: '/tmp/observed-header-docs-' + width + '.png' })
    }

    await page.setViewportSize({
      width: 1440,
      height: 1000
    })
    const savedSidebar = page.locator('[id$="-sidebar-observe-navigation"]')
    const header = page.locator('[data-application-header]')
    const frame = page.locator('[data-application-frame]')
    await header
      .getByRole('button', {
        name: 'Collapse sidebar',
        exact: true
      })
      .waitFor()
    assert.equal(await savedSidebar.getAttribute('data-collapsed'), 'false')
    assert.equal(await frame.locator('[data-application-header]').count(), 1)
    assert.equal(await frame.locator('[id$="-sidebar-observe-navigation"]').count(), 0)
    const sidebarBounds = await savedSidebar.boundingBox()
    const frameBounds = await frame.boundingBox()
    assert.ok(frameBounds.x >= sidebarBounds.x + sidebarBounds.width)
    assert.ok(frameBounds.y > 0)
    assert.ok(Number.parseFloat(await frame.evaluate(el => getComputedStyle(el).borderRadius)) > 0)

    for (const control of [
      header.getByRole('button', {
        name: 'Search',
        exact: true
      }),
      page.getByRole('button', {
        name: 'Appearance',
        exact: true
      }),
      header.getByRole('button', {
        name: 'Notifications',
        exact: true
      })
    ]) {
      const decoration = await control.evaluate(el => ({
        border: getComputedStyle(el).borderWidth,
        shadow: getComputedStyle(el).boxShadow
      }))
      assert.equal(decoration.border, '0px')
      assert.ok(decoration.shadow === 'none' || !decoration.shadow.includes('1px'))
    }

    await header
      .getByRole('button', {
        name: 'Collapse sidebar',
        exact: true
      })
      .click()
    await header
      .getByRole('button', {
        name: 'Expand sidebar',
        exact: true
      })
      .waitFor()
    assert.equal(await savedSidebar.getAttribute('data-collapsed'), 'true')
    await savedSidebar.evaluate(async (element) => {
      await Promise.all(
        element
          .getAnimations({ subtree: true })
          .map(animation => animation.finished.catch(() => {}))
      )
    })
    const railBounds = await savedSidebar.boundingBox()
    assert.ok(railBounds.width < sidebarBounds.width)
    await context.clearCookies()
    await page.reload()
    await header
      .getByRole('button', {
        name: 'Expand sidebar',
        exact: true
      })
      .waitFor()
    assert.equal(await savedSidebar.getAttribute('data-collapsed'), 'true')
    await header
      .getByRole('button', {
        name: 'Expand sidebar',
        exact: true
      })
      .click()
    await page.reload()
    await header
      .getByRole('button', {
        name: 'Collapse sidebar',
        exact: true
      })
      .waitFor()
    assert.equal(await savedSidebar.getAttribute('data-collapsed'), 'false')

    const cases = [
      ['/', '/'],
      ['/dashboards', '/dashboards'],
      ['/dashboards/' + state.dashboard.id, '/dashboards'],
      ['/dashboards/' + state.dashboard.id + '?range=30m', '/dashboards'],
      ['/dashboards/new', '/dashboards'],
      ['/alerts', '/alerts'],
      ['/settings?section=alert-hooks', '/settings'],
      ['/users', '/users'],
      ['/profile', null]
    ]

    for (const [path, active] of cases) {
      await page.goto(baseUrl + path, { waitUntil: 'load' })
      const sidebar = page.locator('[id$="-sidebar-observe-navigation"]')
      await sidebar.waitFor()
      const current = await sidebar
        .locator('nav a[aria-current="page"]')
        .evaluateAll(links => links.map(link => link.getAttribute('href')))
      assert.deepEqual(current, active ? [active] : [], path)
    }

    await page.goto(baseUrl + '/dashboards/' + state.dashboard.id + '?kiosk=1', {
      waitUntil: 'load'
    })
    await page.locator('[data-application-footer]').waitFor()
    assert.equal(await page.locator('[data-application-footer]').count(), 1)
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
