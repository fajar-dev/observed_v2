import { fulfillApi } from './support/api-fixture.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { baseUrl, launchOptions } from './environment.mjs'
import { state } from './fixtures.mjs'

test(
  'large query results render bounded lines and scroll to the final original table row',
  { timeout: 90000 },
  async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      const context = await browser.newContext({
        viewport: {
          width: 1440,
          height: 1100
        }
      })
      const dashboard = structuredClone(state.dashboard)
      const now = Date.now()
      const rows = Array.from({ length: 50000 }, (_, index) => ({
        _time: new Date(now - (49999 - index) * 60).toISOString(),
        reading: index === 12345 ? 9999 : index === 34567 ? -9999 : Math.sin(index),
        sequence: index
      }))
      const panel = dashboard.panels[0]
      panel.type = 'line'
      panel.height = 8
      panel.span = 12
      panel.options.legend = false
      panel.options.decimals = 2
      panel.options.hiddenFields = ['sequence']
      dashboard.panels = [
        panel,
        {
          ...structuredClone(panel),
          id: crypto.randomUUID(),
          type: 'table',
          y: 8,
          title: 'Original query rows',
          options: {
            ...structuredClone(panel.options),
            hiddenFields: [],
            fieldOptions: { sequence: { unit: 'prefix:sample-' } }
          }
        }
      ]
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

        const records = {
          'auth/time-zone': { timeZone: 'UTC' },
          'auth/session': {
            user: {
              id: state.source.id,
              role: 'admin',
              name: 'Capacity test',
              email: 'capacity@example.test',
              enabled: true,
              mfaEnabled: true
            },
            canRefresh: false
          },
          'data-sources': [state.source],
          'dashboards': [dashboard],
          ['dashboards/' + dashboard.id]: dashboard,
          'dashboard-folders': [],
          'variables/resolve': {
            variables: [],
            values: {},
            selections: {},
            errors: {}
          },
          'queries': {
            columns: ['_time', 'reading', 'sequence'],
            rows,
            duration: 1,
            truncated: false,
            rowLimit: 50000,
            timeRange: {
              from: new Date(now - 3600000).toISOString(),
              to: new Date(now).toISOString()
            }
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

      for (const width of [1440, 390]) {
        await page.setViewportSize({
          width,
          height: 1100
        })
        await page.goto(baseUrl + '/dashboards/' + dashboard.id)
        const plot = page.locator('.chart-plot').first()
        await plot.locator('svg').waitFor()
        const paths = await plot
          .locator('svg path[stroke], svg polyline[stroke]')
          .evaluateAll(nodes =>
            nodes.map(node => ({
              points: (node.getAttribute('points') || '').trim().split(/\s+/).length,
              commands: ((node.getAttribute('d') || '').match(/[MLCQ]/g) || []).length
            }))
          )
        assert.ok(paths.length > 0)
        assert.ok(
          paths.every(path => path.points < 9000 && path.commands < 9000),
          'Drawing must be bounded by screen resolution'
        )
        const table = page.locator('.visualization-table')
        await table.getByText('sample-0', { exact: true }).waitFor()
        assert.ok(
          (await table.locator('tbody tr').count()) < 100,
          'Table must virtualize rather than mount all 50000 rows'
        )
        await table.evaluate((element) => {
          element.scrollTop = element.scrollHeight
        })
        await table.getByText('sample-49,999', { exact: true }).waitFor()
        assert.equal(await page.getByText(/Partial query result/).count(), 0)
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
        await page.screenshot({
          path: '/tmp/observed-query-capacity-' + width + '.png',
          fullPage: false
        })
      }

      assert.deepEqual(errors, [])
      await context.close()
    } finally {
      await browser.close()
    }
  }
)
