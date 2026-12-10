import { observeCanvasCharts } from './support/canvas-chart.mjs'
import { fulfillApi } from './support/api-fixture.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { baseUrl, launchOptions } from './environment.mjs'
import { state } from './fixtures.mjs'

test(
  'dense small-value lines stay thin and show readable axis values on desktop and mobile',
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
      dashboard.panels[0].type = 'line'
      dashboard.panels[0].options.lineWidth = 2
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
              min: -0.00003,
              max: 0.00003,
              lineWidth: 1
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
          _time: new Date(now - (299 - index) * 200).toISOString(),
          used: Math.sin(index * 2.3) * 0.00001 * (index % 40 === 0 ? 3 : 1)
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
            truncated: false,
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
          assert.ok(drawing.clips > 0)
          const strokes = drawing.strokes
          assert.ok(strokes.includes(0.75), 'Dense outlines must use a thin stroke')
          const times = drawing.texts.map(item => item.text)
          assert.ok(
            times.some(text => /0\.0000/.test(text)),
            'Small readings must not all round to zero'
          )
          const timeLabels = drawing.texts
            .filter(item => /\d{1,2}:\d{2}/.test(item.text))
            .sort((a, b) => a.x - b.x)
          assert.ok(
            timeLabels.every(
              (label, index) =>
                index === 0 || timeLabels[index - 1].x + timeLabels[index - 1].width <= label.x + 1
            ),
            'Time labels must not overlap'
          )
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
            path: `/tmp/observed-line-readability-${limits}-${width}.png`,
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
