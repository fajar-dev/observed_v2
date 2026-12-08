import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { chromium } from 'playwright-core'
import { baseUrl, launchOptions } from './environment.mjs'
import { fulfillApi } from './support/api-fixture.mjs'
import { state } from './fixtures.mjs'

test(
  'folder labels cannot collide with All folders or General filter choices',
  { timeout: 60000 },
  async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      const folders = ['@all', '@general'].map(name => ({
        id: randomUUID(),
        name
      }))
      const dashboards = ['@all', '@general', ''].map(folder => ({
        ...structuredClone(state.dashboard),
        id: randomUUID(),
        name: folder || 'Unfiled',
        folder
      }))
      const context = await browser.newContext()
      const queries = []
      await context.route('**/api/**', (route) => {
        const url = new URL(route.request().url())
        const path = url.pathname.slice('/api/'.length)

        if (path === 'dashboards') {
          queries.push(url.searchParams.get('folder'))
        }

        const records = {
          'auth/time-zone': { timeZone: 'UTC' },
          'auth/session': {
            user: {
              id: randomUUID(),
              role: 'viewer',
              enabled: true,
              name: 'Analyst'
            },
            canRefresh: false
          },
          'auth/config': {
            setupRequired: false,
            providers: []
          },
          dashboards,
          'dashboard-folders/options': folders,
          'notifications': {
            items: [],
            events: [],
            cursor: '0'
          }
        }

        if (path === 'notifications/stream') {
          return fulfillApi(route, {
            contentType: 'text/event-stream',
            body: 'event: notifications\ndata: {"items":[],"events":[],"cursor":"0"}\n\n'
          })
        }

        return fulfillApi(route, { json: records[path] ?? [] })
      })
      const page = await context.newPage()
      const issues = []
      page.on('pageerror', error => issues.push(error.message))
      await page.goto(baseUrl + '/dashboards')
      const filter = page.getByRole('combobox', {
        name: 'Filter folder',
        exact: true
      })
      await filter.click()
      await page
        .getByRole('option', {
          name: '@all',
          exact: true
        })
        .click()
      await page
        .getByRole('table')
        .getByRole('link', {
          name: '@all',
          exact: true
        })
        .waitFor()
      assert.equal(await page.getByRole('table').getByRole('link').count(), 1)
      await filter.click()
      await page
        .getByRole('option', {
          name: 'General',
          exact: true
        })
        .click()
      await page
        .getByRole('table')
        .getByRole('link', {
          name: 'Unfiled',
          exact: true
        })
        .waitFor()
      assert.equal(await page.getByRole('table').getByRole('link').count(), 1)
      assert.ok(queries.includes('@all'))
      assert.ok(queries.includes(''))
      assert.deepEqual(issues, [])
    } finally {
      await browser.close()
    }
  }
)
