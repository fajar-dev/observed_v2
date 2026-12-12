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
      await context.addInitScript(() => {
        const NativeWorker = window.Worker
        window.chartWorkerStats = {
          created: 0,
          prepared: 0
        }
        window.Worker = class extends NativeWorker {
          constructor(...args) {
            super(...args)
            window.chartWorkerStats.created++
            this.addEventListener('message', (event) => {
              if (event.data.series?.length) {
                window.chartWorkerStats.prepared++
              }
            })
          }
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
        await plot.locator('canvas').waitFor()
        const canvas = plot.locator('canvas').first()
        assert.ok(
          await canvas.evaluate((element) => {
            const context = element.getContext('2d')
            const pixels = context.getImageData(0, 0, element.width, element.height).data

            return pixels.some((value, index) => index % 4 === 3 && value > 0)
          }),
          'Canvas must contain rendered chart pixels'
        )
        assert.equal(await plot.locator('svg').count(), 0)
        const workerStats = await page.evaluate(() => window.chartWorkerStats)
        assert.ok(
          workerStats.prepared > 0,
          'Real module workers must prepare the chart, without silent fallback'
        )
        assert.ok(workerStats.created <= 2, 'Chart workers must remain bounded')
        const table = page.locator('.visualization-table')
        await table.getByText('sample-0', { exact: true }).waitFor()
        assert.ok(
          (await table.locator('tbody tr').count()) <= 100,
          'Table must virtualize rather than mount all 50000 rows'
        )
        assert.equal(
          await table
            .getByRole('button', {
              name: 'Last page',
              exact: true
            })
            .count(),
          0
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
