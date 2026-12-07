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
          await editor.locator('.chart-plot svg').waitFor({ timeout: 10000 })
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
          assert.ok((await plot.locator('clipPath').count()) > 0)
          const strokes = await plot
            .locator('svg path, svg polyline')
            .evaluateAll(nodes =>
              nodes.map(node => Number.parseFloat(getComputedStyle(node).strokeWidth))
            )
          assert.ok(strokes.includes(0.75), 'Dense outlines must use a thin stroke')
          const times = await plot.locator('svg text').allTextContents()
          assert.ok(
            times.some(text => /0\.0000/.test(text)),
            'Small readings must not all round to zero'
          )
          const timeLabels = await plot.locator('svg text').evaluateAll(nodes =>
            nodes
              .filter(node => /\d{1,2}:\d{2}/.test(node.textContent || ''))
              .map(node => ({
                left: node.getBoundingClientRect().left,
                right: node.getBoundingClientRect().right
              }))
              .sort((first, second) => first.left - second.left)
          )
          assert.ok(
            timeLabels.every(
              (label, index) => index === 0 || timeLabels[index - 1].right <= label.left + 1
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
