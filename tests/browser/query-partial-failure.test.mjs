import { fulfillApi } from './support/api-fixture.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { baseUrl, launchOptions } from './environment.mjs'
import { state } from './fixtures.mjs'

test(
  'a surviving dashboard query keeps its own legend when another query fails',
  { timeout: 60000 },
  async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      const context = await browser.newContext({
        viewport: {
          width: 1440,
          height: 1000
        }
      })
      const dashboard = structuredClone(state.dashboard)
      Object.assign(dashboard.panels[0], {
        query: 'failed',
        additionalQueries: ['working'],
        options: {
          ...dashboard.panels[0].options,
          queryAliases: {
            0: 'Unavailable metric',
            1: 'Working metric'
          }
        }
      })
      await context.route('**/api/**', (route) => {
        const path = new URL(route.request().url()).pathname
          .replace('/api/', '')
          .replace(/^(data-sources|dashboard-folders)\/options$/, '$1')

        if (path === 'notifications/stream') {
          return fulfillApi(route, {
            contentType: 'text/event-stream',
            body: 'event: notifications\ndata: {"items":[],"events":[],"cursor":"0"}\n\n'
          })
        }

        if (path === 'queries') {
          if (route.request().postDataJSON().query === 'failed') {
            return fulfillApi(route, {
              status: 502,
              json: { statusMessage: 'Source unavailable' }
            })
          }

          return fulfillApi(route, {
            json: {
              columns: ['_time', '_value'],
              rows: [
                {
                  _time: '2026-11-27T00:00:00Z',
                  _value: 42
                }
              ],
              duration: 1,
              truncated: false
            }
          })
        }

        const records = {
          'auth/time-zone': { timeZone: 'UTC' },
          'auth/session': {
            user: {
              id: state.source.id,
              role: 'admin',
              name: 'Analyst',
              email: 'queries@example.test',
              enabled: true
            },
            canRefresh: false
          },
          ['dashboards/' + dashboard.id]: dashboard,
          'data-sources': [state.source],
          'dashboards': [dashboard],
          'dashboard-folders': [],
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
      await page.goto(baseUrl + '/dashboards/' + dashboard.id)
      const legend = page.getByRole('group', {
        name: 'Chart series',
        exact: true
      })
      await legend
        .getByRole('button', {
          name: 'Working metric',
          exact: true
        })
        .waitFor()
      assert.equal(
        await legend
          .getByRole('button', {
            name: 'Unavailable metric',
            exact: true
          })
          .count(),
        0
      )

      for (const width of [1440, 390]) {
        await page.setViewportSize({
          width,
          height: 1000
        })
        assert.equal(
          await legend
            .getByRole('button', {
              name: 'Working metric',
              exact: true
            })
            .count(),
          1
        )
        assert.equal(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          true
        )
      }

      assert.deepEqual(errors, [])
    } finally {
      await browser.close()
    }
  }
)
