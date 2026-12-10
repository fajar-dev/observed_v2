import { observeCanvasCharts } from './support/canvas-chart.mjs'
import { fulfillApi } from './support/api-fixture.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { baseUrl, launchOptions } from './environment.mjs'
import { state } from './fixtures.mjs'

test(
  'dense large-value bars stay inside the plot with readable ticks, explicit limits and editor controls',
  { timeout: 90000 },
  async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      const context = await browser.newContext({
        viewport: {
          width: 1600,
          height: 1000
        }
      })
      const dashboard = structuredClone(state.dashboard)
      dashboard.panels[0].type = 'bar'
      dashboard.panels[0].options.unit = 'none'
      let custom = false
      const now = Date.now()
      await context.route('**/api/**', (route) => {
        const path = new URL(route.request().url()).pathname
          .replace('/api/', '')
          .replace(/^(data-sources|dashboard-folders)\/options$/, '$1')

        if (path === 'auth/time-zone') {
          return fulfillApi(route, { json: { timeZone: 'UTC' } })
        }

        if (path === 'dashboards/' + dashboard.id) {
          if (custom) {
            Object.assign(dashboard.panels[0].options, {
              min: 3_000_000,
              max: 3_200_000
            })
          }

          return fulfillApi(route, { json: dashboard })
        }

        if (path === 'notifications/stream') {
          return fulfillApi(route, {
            contentType: 'text/event-stream',
            body: 'event: notifications\ndata: {"items":[],"events":[],"cursor":"0"}\n\n'
          })
        }

        const rows = Array.from({ length: 300 }, (_item, index) => ({
          _time: new Date(now - (299 - index) * 12000).toISOString(),
          used: 3_000_000 + index * 500
        }))
        const records = {
          'auth/session': {
            user: {
              id: state.source.id,
              role: 'admin',
              name: 'Analyst',
              email: 'bar@example.test',
              enabled: true
            },
            canRefresh: false
          },
          'data-sources': [state.source],
          'dashboards': [dashboard],
          'dashboard-folders': [],
          'variables/resolve': {
            variables: [],
            values: {},
            selections: {},
            errors: {}
          },
          'queries': {
            columns: ['_time', 'used'],
            rows,
            duration: 1,
            truncated: false
          },
          'notifications': {
            items: [],
            events: [],
            cursor: '0'
          }
        }

        return fulfillApi(route, {
          json: records[path === 'alert-hooks' ? 'alert-hooks/options' : path] ?? []
        })
      })
      await observeCanvasCharts(context)
      const page = await context.newPage()
      const errors = []
      page.on('pageerror', error => errors.push(error.message))

      for (const limits of [false, true]) {
        custom = limits
        await page.goto(baseUrl + '/dashboards/' + dashboard.id)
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

        try {
          await editor.locator('.chart-plot canvas').waitFor({ timeout: 10000 })
        } catch (error) {
          console.log(JSON.stringify(errors))
          console.log(await editor.ariaSnapshot())

          throw error
        }

        for (const width of [1600, 390]) {
          await page.setViewportSize({
            width,
            height: 1000
          })
          await page.waitForTimeout(250)
          const plot = editor.locator('.chart-plot')
          assert.equal(await plot.evaluate(element => getComputedStyle(element).overflow), 'hidden')
          const drawing = await plot
            .locator('canvas')
            .first()
            .evaluate(canvas => window.canvasChartReading(canvas))
          const bounds = await plot.boundingBox()
          assert.ok(drawing.rects.length > 0, 'Bars must draw rectangular geometry')
          assert.ok(
            drawing.rects.every(
              rect =>
                Math.min(rect.x, rect.x + rect.width) >= -1
                && Math.max(rect.x, rect.x + rect.width) <= bounds.width + 1
                && Math.min(rect.y, rect.y + rect.height) >= -1
                && Math.max(rect.y, rect.y + rect.height) <= bounds.height + 1
            ),
            'Bar geometry must remain inside the plot'
          )
          const times = drawing.texts.map(item => item.text)
          assert.ok(times.filter(text => /\d{1,2}:\d{2}/.test(text)).length <= 6)
          assert.equal(
            await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
            true
          )
          await editor
            .getByRole('button', {
              name: 'Run queries',
              exact: true
            })
            .click()
          await page.screenshot({
            path: `/tmp/observed-bar-bounds-${limits}-${width}.png`,
            fullPage: true
          })
        }

        await editor
          .getByRole('button', {
            name: 'Discard',
            exact: true
          })
          .click()
        await page.setViewportSize({
          width: 1600,
          height: 1000
        })
      }

      assert.deepEqual(errors, [])
    } finally {
      await browser.close()
    }
  }
)
