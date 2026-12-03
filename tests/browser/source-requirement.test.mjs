import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { baseUrl, launchOptions } from './environment.mjs'
import { state } from './fixtures.mjs'

async function open(browser, path, options = {}) {
  const context = await browser.newContext({
    viewport: {
      width: options.width ?? 1440,
      height: 1000
    }
  })
  let release
  const ready = new Promise((resolve) => {
    release = resolve
  })
  await context.route('**/api/observe/**', async (route) => {
    const resource = new URL(route.request().url()).pathname.replace('/api/observe/', '')

    if (resource === 'data-sources') {
      if (options.deferred) {
        await ready
      }

      if (options.failed) {
        return route.fulfill({
          status: 503,
          json: { statusMessage: 'Sources temporarily unavailable' }
        })
      }

      return route.fulfill({ json: options.sources ?? [] })
    }

    const notification = {
      items: [],
      events: [],
      unread: 0,
      cursor: '0'
    }

    if (resource === 'notifications/stream') {
      return route.fulfill({
        contentType: 'text/event-stream',
        body: 'event: notifications\ndata: ' + JSON.stringify(notification) + '\n\n'
      })
    }

    const records = {
      'auth/session': {
        user: {
          id: state.dashboard.id,
          name: 'Test Analyst',
          email: 'source-test@example.test',
          enabled: true,
          role: options.role ?? 'admin',
          realtimeAlertToasts: false
        },
        canRefresh: false
      },
      'auth/config': {
        setupRequired: false,
        providers: []
      },
      'dashboards': [],
      'dashboard-folders': [],
      'alert-rules': [],
      'smtp-accounts/options': [],
      'notifications': notification,
      'variables/resolve': {
        variables: [],
        values: {},
        selections: {},
        errors: {}
      }
    }

    return route.fulfill({ json: records[resource] ?? [] })
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(baseUrl + path)

  return {
    page,
    context,
    errors,
    release
  }
}

test(
  'dashboard and alert creation consistently explain missing sources for admins and editors',
  { timeout: 90000 },
  async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      for (const role of ['admin', 'editor']) {
        for (const path of ['/dashboards', '/alerts']) {
          const { page, context, errors } = await open(browser, path, {
            role,
            width: role === 'editor' ? 390 : 1440
          })
          await page.getByText('Connect InfluxDB', { exact: true }).waitFor()
          assert.equal(
            await page
              .getByRole('button', {
                name: path === '/alerts' ? 'New alert rule' : 'New dashboard',
                exact: true
              })
              .isDisabled(),
            true
          )
          const emptyAction = page.getByRole('button', {
            name: 'Create alert rule',
            exact: true
          })

          if (path === '/alerts') {
            assert.equal(await emptyAction.isDisabled(), true)
          } else {
            assert.equal(
              await page
                .getByRole('link', {
                  name: 'Create dashboard',
                  exact: true
                })
                .getAttribute('aria-disabled'),
              'true'
            )
          }

          assert.equal(
            await page
              .getByRole('link', {
                name: 'Open Configuration',
                exact: true
              })
              .count(),
            role === 'admin' ? 1 : 0
          )

          if (role === 'editor') {
            await page
              .getByText(
                'Ask an administrator to connect InfluxDB before creating dashboards and alerts.',
                { exact: true }
              )
              .waitFor()
          }

          if (path === '/dashboards' && role === 'admin') {
            assert.equal(
              await page
                .getByRole('button', {
                  name: 'New folder',
                  exact: true
                })
                .isEnabled(),
              true
            )
          }

          assert.equal(
            await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
            true
          )
          assert.deepEqual(errors, [])
          await context.close()
        }
      }
    } finally {
      await browser.close()
    }
  }
)

test(
  'direct new dashboard disables new panels and saving without blocking row or settings controls',
  { timeout: 60000 },
  async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      const { page, errors } = await open(browser, '/dashboards/new')
      await page.getByText('Connect InfluxDB', { exact: true }).waitFor()
      assert.equal(
        await page
          .getByRole('button', {
            name: 'Save dashboard',
            exact: true
          })
          .isDisabled(),
        true
      )
      await page
        .getByRole('button', {
          name: 'Add to dashboard',
          exact: true
        })
        .click()
      assert.equal(
        await page
          .getByRole('menuitem', {
            name: 'Add panel',
            exact: true
          })
          .getAttribute('aria-disabled'),
        'true'
      )
      assert.equal(
        await page
          .getByRole('menuitem', {
            name: 'Add row',
            exact: true
          })
          .getAttribute('aria-disabled'),
        null
      )
      await page.keyboard.press('Escape')
      await page
        .getByRole('button', {
          name: 'Dashboard actions',
          exact: true
        })
        .click()
      assert.equal(
        await page
          .getByRole('menuitem', {
            name: 'Dashboard settings',
            exact: true
          })
          .getAttribute('aria-disabled'),
        null
      )
      assert.deepEqual(errors, [])
    } finally {
      await browser.close()
    }
  }
)

test(
  'source loading waits before import and fetch errors do not claim configuration is empty',
  { timeout: 60000 },
  async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      const pending = await open(browser, '/dashboards?import=1', {
        deferred: true,
        sources: [state.source]
      })
      await pending.page
        .getByRole('heading', {
          name: 'Dashboards',
          exact: true
        })
        .waitFor()
      assert.equal(await pending.page.getByText('Connect InfluxDB', { exact: true }).count(), 0)
      assert.equal(
        await pending.page
          .getByRole('button', {
            name: 'New dashboard',
            exact: true
          })
          .isDisabled(),
        true
      )
      pending.release()
      const dialog = pending.page.getByRole('dialog')
      await dialog.waitFor()
      await dialog
        .getByRole('button', {
          name: 'Cancel',
          exact: true
        })
        .click()
      await pending.page.waitForURL(
        url => url.pathname === '/dashboards' && !url.searchParams.has('import')
      )
      assert.equal(
        await pending.page
          .getByRole('button', {
            name: 'New dashboard',
            exact: true
          })
          .isEnabled(),
        true
      )
      assert.deepEqual(pending.errors, [])
      await pending.context.close()
      const failed = await open(browser, '/dashboards', { failed: true })
      await failed.page.getByText('Sources temporarily unavailable', { exact: true }).waitFor()
      assert.equal(await failed.page.getByText('Connect InfluxDB', { exact: true }).count(), 0)
      assert.deepEqual(failed.errors, [])
    } finally {
      await browser.close()
    }
  }
)
