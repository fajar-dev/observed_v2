import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { chromium } from 'playwright-core'
import { baseUrl, launchOptions } from './environment.mjs'
import { state } from './fixtures.mjs'

async function home(browser, options = {}) {
  const context = await browser.newContext({
    viewport: options.viewport ?? {
      width: 1440,
      height: 1000
    }
  })
  const configuration = {
    role: 'admin',
    dashboards: [],
    alerts: [],
    sources: [state.source],
    failed: false,
    ...options
  }
  const user = {
    id: randomUUID(),
    name: configuration.name ?? 'Jordan Analyst',
    email: 'home@example.test',
    enabled: true,
    realtimeAlertToasts: false,
    role: configuration.role,
    ...(configuration.permissions ? { permissions: configuration.permissions } : {})
  }
  await context.route('**/api/observe/**', (route) => {
    const path = new URL(route.request().url()).pathname.replace('/api/observe/', '')

    if (path === 'auth/time-zone') {
      return route.fulfill({ json: { timeZone: 'UTC' } })
    }

    if (configuration.failed && ['dashboards', 'alert-rules'].includes(path)) {
      return route.fulfill({
        status: 503,
        json: { statusMessage: 'Temporarily unavailable' }
      })
    }

    const notification = {
      items: configuration.events ?? [],
      events: [],
      unread: 0,
      cursor: '0'
    }

    if (path === 'notifications/stream') {
      return route.fulfill({
        contentType: 'text/event-stream',
        body: 'event: notifications\ndata: ' + JSON.stringify(notification) + '\n\n'
      })
    }

    const records = {
      'auth/session': {
        user,
        canRefresh: false
      },
      'auth/config': {
        setupRequired: false,
        providers: []
      },
      'data-sources': configuration.sources,
      'smtp-accounts/options': configuration.accounts ?? [],
      'dashboards': configuration.dashboards,
      'alert-rules': configuration.alerts,
      'notifications': notification,
      'dashboard-folders': [],
      'variables/resolve': {
        variables: [],
        values: {},
        selections: {},
        errors: {}
      },
      'queries': {
        columns: [],
        rows: [],
        duration: 0,
        truncated: false
      }
    }

    return route.fulfill({
      json: records[path === 'smtp-accounts' ? 'smtp-accounts/options' : path] ?? []
    })
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(baseUrl)
  await page
    .getByRole('heading', {
      name: 'Welcome back, ' + user.name.trim().split(/\s+/)[0],
      exact: true
    })
    .waitFor()

  return {
    page,
    context,
    configuration,
    errors
  }
}

test(
  'home prioritizes actual alert conditions and displays permitted dashboards and activity',
  { timeout: 90000 },
  async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      const dashboards = Array.from({ length: 6 }, (_, index) => ({
        ...state.dashboard,
        id: randomUUID(),
        name: `Service ${index + 1} metrics`,
        description: 'Application metrics and trends.'
      }))
      const rules = ['normal', 'firing', 'error', 'no_data', undefined].map((phase, index) => ({
        ...state.alert,
        id: randomUUID(),
        name: `Rule ${index}`,
        evaluation: phase
          ? {
              state: phase,
              value: phase === 'error' || phase === 'no_data' ? null : 1,
              time: new Date().toISOString()
            }
          : undefined
      }))
      rules.push({
        ...state.alert,
        id: randomUUID(),
        name: 'Paused threshold',
        enabled: false,
        evaluation: {
          state: 'firing',
          value: 90,
          time: new Date().toISOString()
        }
      })
      const events = [
        {
          id: randomUUID(),
          alertRuleId: rules[1].id,
          alertName: 'Instance latency recovery',
          sourceName: state.source.name,
          state: 'recovered',
          occurredAt: new Date().toISOString(),
          sequence: '1',
          readAt: null
        }
      ]
      const { page, errors } = await home(browser, {
        dashboards,
        alerts: rules,
        events,
        accounts: [state.first, state.second]
      })
      const panel = page.getByRole('region', { name: 'Alerts needing attention' })
      await panel.getByText('Not evaluated', { exact: true }).waitFor()
      assert.deepEqual(
        await panel
          .locator('li')
          .evaluateAll(rows => rows.map(row => row.querySelector('p').textContent.trim())),
        ['Rule 1', 'Rule 2', 'Rule 3', 'Rule 4']
      )

      for (const label of ['Firing', 'Error', 'No data', 'Not evaluated']) {
        assert.equal(await panel.getByText(label, { exact: true }).count(), 1)
      }

      const summary = page.getByRole('region', { name: 'Monitoring summary' })
      await summary.getByText('SMTP accounts', { exact: true }).waitFor()
      assert.equal(await summary.getByText('Needs attention', { exact: true }).count(), 0)

      for (const count of ['6', '5', '2', '1']) {
        assert.equal(await summary.getByText(count, { exact: true }).count(), 1)
      }

      const activity = page.getByRole('region', { name: 'Recent monitoring activity' })
      await activity.getByText('Instance latency recovery', { exact: true }).waitFor()
      assert.equal(
        await page
          .getByRole('link', {
            name: dashboards[0].name,
            exact: true
          })
          .getAttribute('href'),
        '/dashboards/' + dashboards[0].id
      )
      assert.equal(await page.title(), 'Overview · Observed')
      assert.equal(
        await page
          .getByRole('navigation', {
            name: 'Quick access',
            exact: true
          })
          .count(),
        0
      )

      for (const width of [1440, 390, 320]) {
        await page.setViewportSize({
          width,
          height: 1000
        })
        await page.waitForTimeout(100)
        assert.equal(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          true,
          'Home overflow at ' + width
        )
      }

      assert.deepEqual(errors, [])
    } finally {
      await browser.close()
    }
  }
)

test(
  'empty home stays quiet and restricted accounts do not advertise administrator actions',
  { timeout: 90000 },
  async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      const admin = await home(browser, { sources: [] })
      await admin.page.getByText('No dashboards yet', { exact: true }).waitFor()
      assert.equal(
        await admin.page
          .getByRole('link', {
            name: 'Add data source',
            exact: true
          })
          .count(),
        0
      )
      assert.equal(
        await admin.page.getByText('Connect your first metric source', { exact: true }).count(),
        0
      )
      assert.equal(
        await admin.page.getByRole('link', { name: /^Create (dashboard|alert)$/ }).count(),
        0
      )

      for (const width of [1440, 390]) {
        await admin.page.setViewportSize({
          width,
          height: 1000
        })
        assert.equal(
          await admin.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          true
        )
        await admin.page.screenshot({
          path: `/tmp/observed-empty-home-${width}.png`,
          fullPage: true
        })
      }

      assert.deepEqual(admin.errors, [])
      await admin.context.close()
      const viewer = await home(browser, { role: 'viewer' })
      await viewer.page.getByText('Your monitoring home is ready', { exact: true }).waitFor()
      assert.equal(
        await viewer.page
          .getByRole('button', {
            name: 'Quick access',
            exact: true
          })
          .count(),
        0
      )
      assert.equal(
        await viewer.page
          .getByRole('link', {
            name: 'Configuration',
            exact: true
          })
          .count(),
        0
      )
      assert.equal(
        await viewer.page
          .getByRole('button', {
            name: 'Account menu',
            exact: true
          })
          .count(),
        1
      )
      assert.equal(
        await viewer.page.getByRole('region', { name: 'Alerts needing attention' }).count(),
        0
      )
      assert.deepEqual(viewer.errors, [])
      await viewer.context.close()
      const editor = await home(browser, { role: 'editor' })
      await editor.page
        .getByRole('button', {
          name: 'Quick access',
          exact: true
        })
        .waitFor()
      await editor.page
        .getByRole('button', {
          name: 'Quick access',
          exact: true
        })
        .click()
      assert.equal(
        await editor.page
          .getByRole('menuitem', {
            name: 'New dashboard',
            exact: true
          })
          .getAttribute('href'),
        '/dashboards/new'
      )
      assert.equal(
        await editor.page
          .getByRole('menuitem', {
            name: 'New alert rule',
            exact: true
          })
          .getAttribute('href'),
        '/alerts?new=1'
      )
      assert.equal(
        await editor.page
          .getByRole('menuitem', {
            name: 'Import JSON',
            exact: true
          })
          .count(),
        0
      )
      await editor.page.keyboard.press('Escape')
      assert.equal(
        await editor.page
          .getByRole('navigation', {
            name: 'Quick access',
            exact: true
          })
          .count(),
        0
      )
      assert.deepEqual(editor.errors, [])
    } finally {
      await browser.close()
    }
  }
)

test(
  'home failures do not report an empty or normal monitoring state and can be retried',
  { timeout: 90000 },
  async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      const { page, configuration, errors } = await home(browser, { failed: true })
      const dashboards = page.getByRole('region', { name: 'Your dashboards' })
      const alerts = page.getByRole('region', { name: 'Alerts needing attention' })
      await dashboards.getByText('Dashboards are unavailable', { exact: true }).waitFor()
      await alerts.getByText('Alert status is unavailable', { exact: true }).waitFor()
      assert.equal(await page.getByText('No alerts need attention', { exact: true }).count(), 0)
      configuration.failed = false
      await dashboards
        .getByRole('button', {
          name: 'Try again',
          exact: true
        })
        .click()
      await dashboards.getByText('No dashboards yet', { exact: true }).waitFor()
      await alerts
        .getByRole('button', {
          name: 'Try again',
          exact: true
        })
        .click()
      await alerts.getByText('No active alert rules', { exact: true }).waitFor()
      assert.deepEqual(errors, [])
    } finally {
      await browser.close()
    }
  }
)

test(
  'a single dashboard fills its row and empty activity remains compact',
  { timeout: 90000 },
  async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      const { page, errors } = await home(browser, {
        dashboards: [state.dashboard],
        alerts: [
          {
            ...state.alert,
            evaluation: {
              state: 'error',
              value: null,
              time: new Date().toISOString()
            }
          }
        ]
      })
      const dashboards = page.getByRole('region', { name: 'Your dashboards' })
      const link = dashboards.getByRole('link', {
        name: state.dashboard.name,
        exact: true
      })
      await link.waitFor()
      await page
        .getByRole('region', { name: 'Recent monitoring activity' })
        .getByText('No alert activity yet. Firing and recovery updates will appear here.', {
          exact: true
        })
        .waitFor()

      for (const width of [1440, 390, 320]) {
        await page.setViewportSize({
          width,
          height: 1000
        })
        await page.waitForTimeout(100)
        const panelBounds = await dashboards.boundingBox()
        const rowBounds = await link.boundingBox()
        assert.ok(
          rowBounds.width >= panelBounds.width - 4,
          'A single dashboard must use the full list width'
        )
        const activityBounds = await page
          .getByRole('region', { name: 'Recent monitoring activity' })
          .boundingBox()
        assert.ok(activityBounds.height < 180, 'Empty activity must not reserve a large card')
        assert.equal(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          true
        )
        await page.screenshot({
          path: `/tmp/observed-home-single-${width}.png`,
          fullPage: true
        })
      }

      assert.deepEqual(errors, [])
    } finally {
      await browser.close()
    }
  }
)

async function assertCount(page, label, value) {
  const summary = page.getByRole('region', { name: 'Monitoring summary' })
  const card = summary.getByText(label, { exact: true }).locator('xpath=../..')
  await card.getByText(String(value), { exact: true }).waitFor()
}

test(
  'home counts reflect selected resources and preserve creation access for editors without grants',
  { timeout: 90000 },
  async () => {
    const browser = await chromium.launch(launchOptions)
    const scope = (ids = []) => ({
      scope: ids.length ? 'selected' : 'none',
      access: 'view',
      grants: ids.map(id => ({
        id,
        access: 'view'
      }))
    })

    try {
      const allowedRule = {
        ...state.alert,
        id: randomUUID(),
        enabled: true,
        evaluation: {
          state: 'normal',
          value: 1,
          time: new Date().toISOString()
        }
      }
      const pausedRule = {
        ...state.alert,
        id: randomUUID(),
        name: 'Paused threshold',
        enabled: false,
        evaluation: {
          state: 'firing',
          value: 90,
          time: new Date().toISOString()
        }
      }
      const viewer = await home(browser, {
        role: 'viewer',
        permissions: {
          dashboards: scope([state.dashboard.id]),
          alerts: scope([allowedRule.id, pausedRule.id])
        },
        dashboards: [state.dashboard],
        alerts: [allowedRule, pausedRule],
        accounts: [state.first]
      })
      await assertCount(viewer.page, 'Dashboards', 1)
      await assertCount(viewer.page, 'Active rules', 1)
      await assertCount(viewer.page, 'SMTP accounts', 1)
      assert.equal(
        await viewer.page
          .getByRole('region', { name: 'Monitoring summary' })
          .getByText('Data sources', { exact: true })
          .count(),
        0
      )
      assert.equal(
        await viewer.page
          .getByRole('button', {
            name: 'Quick access',
            exact: true
          })
          .count(),
        0
      )
      await viewer.page.getByText('No alerts need attention', { exact: true }).waitFor()
      assert.equal(await viewer.page.getByText('Paused threshold', { exact: true }).count(), 0)
      await viewer.context.close()
      const onlyAlerts = await home(browser, {
        role: 'viewer',
        permissions: {
          dashboards: scope(),
          alerts: scope([allowedRule.id])
        },
        alerts: [allowedRule],
        accounts: [state.first]
      })
      await assertCount(onlyAlerts.page, 'Active rules', 1)
      assert.equal(
        await onlyAlerts.page.getByRole('region', { name: 'Your dashboards' }).count(),
        0
      )
      await onlyAlerts.context.close()
      const editor = await home(browser, {
        role: 'editor',
        permissions: {
          dashboards: scope(),
          alerts: scope()
        },
        accounts: [state.first, state.second]
      })
      await assertCount(editor.page, 'Dashboards', 0)
      await assertCount(editor.page, 'Active rules', 0)
      await assertCount(editor.page, 'SMTP accounts', 2)
      await editor.page
        .getByRole('button', {
          name: 'Quick access',
          exact: true
        })
        .click()
      assert.equal(
        await editor.page
          .getByRole('menuitem', {
            name: 'New dashboard',
            exact: true
          })
          .getAttribute('aria-disabled'),
        null
      )
      assert.deepEqual([...viewer.errors, ...onlyAlerts.errors, ...editor.errors], [])
    } finally {
      await browser.close()
    }
  }
)

test(
  'Quick access opens dashboard and alert editors on desktop and mobile',
  { timeout: 90000 },
  async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      for (const width of [1440, 390]) {
        const { page, errors, context } = await home(browser, {
          role: 'editor',
          viewport: {
            width,
            height: 1000
          }
        })
        await page
          .getByRole('button', {
            name: 'Quick access',
            exact: true
          })
          .click()
        await page
          .getByRole('menuitem', {
            name: 'New dashboard',
            exact: true
          })
          .click()
        await page.waitForURL('**/dashboards/new')
        await page
          .getByRole('heading', {
            name: 'New dashboard',
            exact: true
          })
          .waitFor()
        await page
          .getByRole('button', {
            name: 'Add to dashboard',
            exact: true
          })
          .click()
        await page
          .getByRole('menuitem', {
            name: 'Add panel',
            exact: true
          })
          .click()
        const panel = page.getByRole('dialog', {
          name: 'Edit panel',
          exact: true
        })
        await panel.waitFor()
        await panel
          .getByRole('button', {
            name: 'Discard',
            exact: true
          })
          .click()
        await panel.waitFor({ state: 'hidden' })
        await page.goto(baseUrl)
        await page
          .getByRole('button', {
            name: 'Quick access',
            exact: true
          })
          .click()
        await page
          .getByRole('menuitem', {
            name: 'New alert rule',
            exact: true
          })
          .click()
        await page.waitForURL('**/alerts?new=1')
        const alert = page.getByRole('dialog', {
          name: 'New alert rule',
          exact: true
        })
        await alert.waitFor()
        await alert
          .getByRole('button', {
            name: 'Cancel',
            exact: true
          })
          .click()
        await alert.waitFor({ state: 'hidden' })
        await page.waitForURL(url => url.pathname === '/alerts' && !url.searchParams.has('new'))
        assert.deepEqual(errors, [])
        await context.close()
      }

      const empty = await home(browser, { sources: [] })
      await empty.page.getByText('No dashboards yet', { exact: true }).waitFor()
      assert.equal(
        await empty.page
          .getByRole('link', {
            name: 'Add data source',
            exact: true
          })
          .count(),
        0
      )
      await empty.page
        .getByRole('button', {
          name: 'Quick access',
          exact: true
        })
        .click()
      assert.equal(
        await empty.page
          .getByRole('menuitem', {
            name: 'New alert rule',
            exact: true
          })
          .getAttribute('aria-disabled'),
        'true'
      )
      assert.equal(
        await empty.page
          .getByRole('menuitem', {
            name: 'New dashboard',
            exact: true
          })
          .getAttribute('aria-disabled'),
        'true'
      )
      assert.equal(await empty.page.getByText('Connect InfluxDB', { exact: true }).count(), 0)
      assert.deepEqual(empty.errors, [])
    } finally {
      await browser.close()
    }
  }
)

test(
  'home handles long names without clipping count labels or displacing Quick access',
  { timeout: 90000 },
  async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      const name = 'W'.repeat(100)
      const dashboard = {
        ...state.dashboard,
        name: 'Service'.repeat(24),
        folder: 'NorthSpan'.repeat(13),
        description: 'Metric'.repeat(160)
      }
      const { page, errors } = await home(browser, {
        name,
        dashboards: [dashboard],
        alerts: [
          {
            ...state.alert,
            name: 'Threshold'.repeat(13),
            evaluation: {
              state: 'firing',
              value: 90,
              time: new Date().toISOString()
            }
          }
        ]
      })
      await page
        .getByRole('link', {
          name: dashboard.name,
          exact: true
        })
        .waitFor()

      for (const width of [1920, 1440, 1024, 768, 390, 320]) {
        await page.setViewportSize({
          width,
          height: 1000
        })
        await page.waitForTimeout(150)
        assert.equal(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          true,
          'Home overflow at ' + width
        )
        const titleFits = await page
          .getByRole('heading', {
            name: 'Welcome back, ' + name,
            exact: true
          })
          .evaluate(
            element =>
              element.clientHeight <= parseFloat(getComputedStyle(element).lineHeight) * 2 + 1
          )
        assert.equal(titleFits, true, 'Long greeting exceeds two lines at ' + width)
        const button = page.getByRole('button', {
          name: 'Quick access',
          exact: true
        })
        const bounds = await button.boundingBox()
        assert.ok(
          bounds.x >= 0 && bounds.x + bounds.width <= width,
          'Quick access displaced at ' + width
        )
        const clipped = await page
          .getByRole('region', { name: 'Monitoring summary' })
          .locator('p')
          .evaluateAll(nodes =>
            nodes
              .filter(node => node.scrollWidth > node.clientWidth + 1)
              .map(node => node.textContent.trim())
          )
        assert.deepEqual(clipped, [], 'Count text clipped at ' + width)
        await button.click()
        const menu = page.getByRole('menu')
        await menu.waitFor()
        const menuBounds = await menu.boundingBox()
        assert.ok(
          menuBounds.x >= 0 && menuBounds.x + menuBounds.width <= width + 1,
          'Menu overflows at ' + width
        )
        await page.keyboard.press('Escape')
        await menu.waitFor({ state: 'hidden' })
        await page.screenshot({
          path: `/tmp/observed-overview-audit-${width}.png`,
          fullPage: true
        })
      }

      assert.deepEqual(errors, [])
    } finally {
      await browser.close()
    }
  }
)
