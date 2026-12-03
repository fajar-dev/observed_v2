import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { baseUrl, launchOptions } from './environment.mjs'
import { state } from './fixtures.mjs'

test('dashboard absolute ranges use the configured zone instead of the browser zone', async () => {
  const browser = await chromium.launch(launchOptions)

  try {
    const context = await browser.newContext({
      timezoneId: 'America/Los_Angeles',
      viewport: {
        width: 1440,
        height: 900
      }
    })
    let request
    const errors = []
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
              role: 'admin',
              enabled: true
            },
            canRefresh: false
          }
        })
      }

      if (path === 'dashboards') {
        return route.fulfill({ json: [state.dashboard] })
      }

      if (path === 'dashboards/' + state.dashboard.id) {
        return route.fulfill({ json: state.dashboard })
      }

      if (path === 'data-sources') {
        return route.fulfill({ json: [state.source] })
      }

      if (path === 'notifications') {
        return route.fulfill({
          json: {
            items: [],
            events: [],
            unread: 0,
            cursor: '0'
          }
        })
      }

      if (path === 'queries') {
        request = route.request().postDataJSON()

        return route.fulfill({
          json: {
            rows: [],
            columns: [],
            duration: 0,
            truncated: false
          }
        })
      }

      return route.fulfill({ json: [] })
    })
    const page = await context.newPage()
    page.on('pageerror', error => errors.push(error.message))
    await page.goto(baseUrl + '/dashboards/' + state.dashboard.id)
    await page
      .getByRole('button', {
        name: 'Time range',
        exact: true
      })
      .click()
    await page.getByText('Time zone · Asia/Jakarta', { exact: true }).waitFor()
    await page.getByPlaceholder('Start date and time').fill('2026-11-25T08:00:00')
    await page.getByPlaceholder('End date and time').fill('2026-11-25T09:00:00')
    const query = page.waitForResponse(response => response.url().endsWith('/api/observe/queries'))
    await page
      .getByRole('button', {
        name: 'Apply time range',
        exact: true
      })
      .click()
    await query
    assert.equal(request.from, '2026-11-25T01:00:00.000Z')
    assert.equal(request.to, '2026-11-25T02:00:00.000Z')
    await page
      .getByRole('button', {
        name: 'Time range',
        exact: true
      })
      .click()
    assert.equal(
      await page.getByPlaceholder('Start date and time').inputValue(),
      '2026-11-25T08:00'
    )
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})
