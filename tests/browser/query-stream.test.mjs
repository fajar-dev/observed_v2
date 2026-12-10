import { test } from 'node:test'
import assert from 'node:assert/strict'
import protobuf from 'protobufjs'
import { chromium } from 'playwright-core'
import { launchOptions } from './environment.mjs'
import { fixture } from './support/panel-editor.mjs'
import { state } from './fixtures.mjs'

const type = 'application/vnd.observed.query.v1+protobuf'
const root = await protobuf.load(
  new URL('../../shared/transport/query-stream.proto', import.meta.url).pathname
)
const Frame = root.lookupType('observed.query.v1.Frame')

function wire(rows, complete = true, error = '') {
  const output = []

  for (let offset = 0; offset < rows.length; offset += 1024) {
    const batch = rows.slice(offset, offset + 1024)
    const dictionary = batch.map(row => row._time)
    output.push(
      Frame.encodeDelimited({
        version: 1,
        columns: ['_time', 'reading'],
        dictionary,
        rows: batch.map((row, index) => ({
          cells: [{ stringIndex: index }, { number: row.reading }]
        }))
      }).finish()
    )
  }

  if (error) {
    output.push(
      Frame.encodeDelimited({
        version: 1,
        error,
        status: 502
      }).finish()
    )
  } else if (complete) {
    output.push(
      Frame.encodeDelimited({
        version: 1,
        complete: true,
        rowCount: rows.length,
        durationMs: 12,
        from: rows[0]._time,
        to: rows.at(-1)._time
      }).finish()
    )
  }

  return Buffer.concat(output)
}

test(
  'exact protobuf results decode in Workers, render peaks, expose raw data pages and zoom without another query',
  { timeout: 90000 },
  async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      const dashboard = structuredClone(state.dashboard)
      const panel = dashboard.panels[0]
      panel.type = 'line'
      panel.options.legend = true
      panel.options.legendMode = 'table'
      panel.options.legendCalculations = ['min', 'max', 'count']
      panel.options.decimals = 6
      panel.options.unit = 'g'
      panel.title = 'Exact acceleration'
      panel.query =
        'from(bucket: "sensor") |> range(start: v.timeRangeStart) |> aggregateWindow(every: 500ms, fn: mean, createEmpty: false)'
      dashboard.panels = [panel]
      const now = Date.now()
      const rows = Array.from({ length: 100000 }, (_, index) => ({
        _time: new Date(now - (99999 - index) * 500).toISOString(),
        reading: index === 12345 ? 9.123456 : index === 54321 ? -8.654321 : 0.0036
      }))
      const app = await fixture(browser, dashboard)
      const page = app.page
      const requests = []
      await page.context().addInitScript(() => {
        const Original = window.Worker
        window.queryWorkers = []
        window.Worker = class extends Original {
          constructor(...args) {
            super(...args)
            window.queryWorkers.push(String(args[0]))
          }
        }
      })
      await page.route('**/api/queries', async (route) => {
        assert.equal(
          route.request().headers().accept,
          'application/vnd.observed.query.overview.v1+protobuf'
        )
        const input = route.request().postDataJSON()
        assert.equal(input.resolution, undefined)
        assert.equal(input.maxDataPoints, undefined)
        requests.push(input)
        await route.fulfill({
          status: 200,
          contentType: type,
          body: wire(rows)
        })
      })
      await page.reload()
      const plot = page.locator('.chart-plot').first()
      await plot.locator('canvas').waitFor()
      assert.ok(
        (await page.evaluate(() => window.queryWorkers)).some(url =>
          url.includes('query-stream.worker')
        )
      )
      await page.getByText('9.123456 g', { exact: true }).waitFor()
      await page.getByText('-8.654321 g', { exact: true }).waitFor()
      const before = requests.length
      const bounds = await plot.boundingBox()
      await page.mouse.move(bounds.x + bounds.width * 0.5, bounds.y + bounds.height * 0.5)
      await page.keyboard.down('Shift')
      await page.mouse.wheel(0, -400)
      await page.keyboard.up('Shift')
      await page
        .getByRole('button', {
          name: 'Reset zoom',
          exact: true
        })
        .waitFor()
      assert.equal(
        requests.length,
        before,
        'Zoom must use retained values without changing/reissuing the query'
      )
      await page
        .getByRole('button', {
          name: 'Reset zoom',
          exact: true
        })
        .click()
      await page.screenshot({ path: '/tmp/observed-exact-stream-chart.png' })
      await page.locator('.panel-menu').first().click()
      await page
        .getByRole('menuitem', {
          name: 'Query inspector',
          exact: true
        })
        .click()
      const inspector = page.getByRole('dialog', {
        name: 'Query inspector',
        exact: true
      })
      await inspector
        .getByRole('tab', {
          name: 'Data',
          exact: true
        })
        .click()
      await inspector.getByText(rows[0]._time, { exact: true }).waitFor()
      await inspector
        .getByRole('button', {
          name: 'Last page',
          exact: true
        })
        .click()
      await inspector.getByText(rows.at(-1)._time, { exact: true }).waitFor()
      assert.ok((await inspector.locator('tbody tr').count()) <= 100)
      await inspector
        .getByRole('tab', {
          name: 'JSON',
          exact: true
        })
        .click()
      const preview = await inspector.locator('pre').innerText()
      assert.match(preview, /"previewRows": 100/)
      assert.match(preview, /"totalRows": 100000/)
      assert.ok(preview.length < 100000)
      assert.deepEqual(app.issues, [])
    } finally {
      await browser.close()
    }
  }
)

test(
  'missing completion and late errors remain failures instead of successful partial charts',
  { timeout: 60000 },
  async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      const dashboard = structuredClone(state.dashboard)
      dashboard.panels = [dashboard.panels[0]]
      const app = await fixture(browser, dashboard)
      const rows = [
        {
          _time: new Date().toISOString(),
          reading: 0.00000123
        }
      ]
      await app.page.route('**/api/queries', route =>
        route.fulfill({
          status: 200,
          contentType: type,
          body: wire(rows, false)
        })
      )
      await app.page.reload()
      await app.page
        .getByText(/Query stream ended before completion/)
        .first()
        .waitFor()
      assert.equal(await app.page.locator('.chart-plot canvas').count(), 0)
      await app.page.route('**/api/queries', route =>
        route.fulfill({
          status: 200,
          contentType: type,
          body: wire(rows, false, 'Synthetic source disconnected')
        })
      )
      await app.page.reload()
      await app.page
        .getByText(/Synthetic source disconnected/)
        .first()
        .waitFor()
      assert.equal(await app.page.locator('.chart-plot canvas').count(), 0)
      assert.deepEqual(app.issues, [])
    } finally {
      await browser.close()
    }
  }
)
