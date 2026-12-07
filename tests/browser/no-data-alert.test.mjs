import { fulfillApi } from './support/api-fixture.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { chromium } from 'playwright-core'
import { baseUrl, launchOptions } from './environment.mjs'
import { state } from './fixtures.mjs'

async function fixture(browser, width = 1440) {
  const context = await browser.newContext({
    viewport: {
      width,
      height: 1000
    }
  })
  const dashboard = structuredClone(state.dashboard)
  dashboard.panels[0].options.freshness = {
    enabled: true,
    delayedAfter: 60,
    offlineAfter: 120,
    timestampField: '',
    field: ''
  }
  const at = Date.now()
  let previewBody
  let savedRule
  await context.route('**/api/**', (route) => {
    const path = new URL(route.request().url()).pathname
      .replace('/api/', '')
      .replace(/^(data-sources|dashboard-folders)\/options$/, '$1')

    if (path === 'queries') {
      const statement = route.request().postDataJSON().query

      if (statement.includes('schema.')) {
        const value = statement.includes('measurementFieldKeys')
          ? 'value'
          : statement.includes('measurementTagKeys')
            ? 'device'
            : 'readings'

        return fulfillApi(route, {
          json: {
            columns: ['_value'],
            rows: [{ _value: value }],
            duration: 1,
            truncated: false
          }
        })
      }

      return fulfillApi(route, {
        json: {
          columns: ['_time', '_value'],
          rows: [
            {
              _time: new Date(at).toISOString(),
              _value: 42
            }
          ],
          truncated: false,
          duration: 1,
          timeRange: {
            from: new Date(at - 3600000).toISOString(),
            to: new Date(at).toISOString()
          }
        }
      })
    }

    if (path === 'alert-rules/preview') {
      previewBody = route.request().postDataJSON()

      return fulfillApi(route, {
        json: {
          state: 'firing',
          condition: 'no_data',
          value: null,
          lastSeen: null,
          time: new Date(at).toISOString(),
          queryResult: {
            columns: [],
            rows: [],
            duration: 1,
            truncated: false
          }
        }
      })
    }

    if (path === 'alert-rules' && route.request().method() === 'POST') {
      savedRule = {
        ...route.request().postDataJSON(),
        id: randomUUID()
      }

      return fulfillApi(route, { json: savedRule })
    }

    if (path === 'dashboards/' + dashboard.id && route.request().method() === 'PUT') {
      Object.assign(dashboard, route.request().postDataJSON(), { revision: dashboard.revision + 1 })
    }

    if (path === 'notifications/stream') {
      return fulfillApi(route, {
        contentType: 'text/event-stream',
        body: 'event: notifications\ndata: {"items":[],"events":[],"cursor":"0"}\n\n'
      })
    }

    const records = {
      'auth/time-zone': { timeZone: 'UTC' },
      'auth/config': {
        setupRequired: false,
        providers: []
      },
      'auth/session': {
        user: {
          id: randomUUID(),
          name: 'Test analyst',
          email: 'freshness@example.test',
          role: 'admin',
          enabled: true
        },
        canRefresh: false
      },
      'data-sources': [state.source],
      'dashboards': [dashboard],
      ['dashboards/' + dashboard.id]: dashboard,
      'alert-rules': savedRule ? [savedRule] : [],
      'variables/resolve': {
        variables: [],
        values: {},
        selections: {},
        errors: {}
      },
      'notifications': {
        items: [],
        events: [],
        cursor: '0'
      }
    }

    return fulfillApi(route, { json: records[path] ?? [] })
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))

  return {
    context,
    page,
    dashboard,
    at,
    errors,
    preview: () => previewBody,
    saved: () => savedRule
  }
}

test(
  'dashboard panels retain their original headers on desktop and mobile',
  { timeout: 120000 },
  async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      for (const width of [1440, 390]) {
        const { context, page, dashboard, errors } = await fixture(browser, width)
        await page.goto(baseUrl + '/dashboards/' + dashboard.id)
        await page.locator('[data-panel-snapshot]').first().waitFor()
        assert.equal(await page.locator('[data-data-freshness]').count(), 0)
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
        await page.screenshot({
          path: '/tmp/observed-restored-panel-' + width + '.png',
          fullPage: true
        })
        await page
          .getByRole('button', {
            name: 'Edit dashboard',
            exact: true
          })
          .click()
        await page
          .getByRole('button', {
            name: 'Panel actions',
            exact: true
          })
          .first()
          .click()
        await page
          .getByRole('menuitem', {
            name: 'Edit',
            exact: true
          })
          .click()
        const editor = page.getByRole('dialog', {
          name: 'Edit panel',
          exact: true
        })
        await editor.waitFor()
        assert.equal(
          await editor
            .getByRole('heading', {
              name: 'Data freshness',
              exact: true
            })
            .count(),
          0
        )
        assert.equal(await editor.locator('[data-data-freshness]').count(), 0)
        assert.deepEqual(errors, [])
        await context.close()
      }
    } finally {
      await browser.close()
    }
  }
)

test(
  'the no-data alert editor previews and saves its duration on desktop and mobile',
  { timeout: 120000 },
  async () => {
    const browser = await chromium.launch(launchOptions)
    const {
      context, page, preview, saved, errors
    } = await fixture(browser)

    try {
      await page.goto(baseUrl + '/alerts?new=1')
      const alert = page.getByRole('dialog', {
        name: 'New alert rule',
        exact: true
      })
      await alert.getByLabel('Rule name', { exact: false }).fill('Metric data stopped')
      await alert
        .getByRole('combobox', {
          name: 'Alert type',
          exact: true
        })
        .click()
      await page
        .getByRole('option', {
          name: 'No data',
          exact: true
        })
        .click()
      await alert.getByLabel('No data for (seconds)', { exact: false }).fill('300')
      await alert
        .getByRole('tab', {
          name: 'Code',
          exact: true
        })
        .click()
      await alert
        .getByRole('textbox', {
          name: 'Query',
          exact: true
        })
        .fill(
          'from(bucket: v.defaultBucket) |> range(start: v.timeRangeStart, stop: v.timeRangeStop) |> last()'
        )
      await alert
        .getByRole('button', {
          name: 'Preview condition',
          exact: true
        })
        .click()
      await alert.getByText('firing · No readings', { exact: true }).waitFor()
      assert.equal(preview().condition, 'no_data')
      assert.equal(preview().noDataFor, 300)
      await page.setViewportSize({
        width: 390,
        height: 844
      })
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await alert.getByLabel('Reading field', { exact: true }).scrollIntoViewIfNeeded()
      await page.screenshot({
        path: '/tmp/observed-no-data-alert-mobile.png',
        fullPage: true
      })
      await alert
        .getByRole('button', {
          name: 'Save rule',
          exact: true
        })
        .click()
      await alert.waitFor({ state: 'hidden' })
      assert.equal(saved().condition, 'no_data')
      assert.equal(saved().noDataFor, 300)
      assert.deepEqual(errors, [])
    } finally {
      await context.close()
      await browser.close()
    }
  }
)
