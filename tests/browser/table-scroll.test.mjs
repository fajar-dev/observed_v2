import { test } from 'node:test'
import assert from 'node:assert/strict'
import protobuf from 'protobufjs'
import { chromium } from 'playwright-core'
import { launchOptions } from './environment.mjs'
import { fixture } from './support/panel-editor.mjs'
import { state } from './fixtures.mjs'
import { fulfillApi } from './support/api-fixture.mjs'

const schema = await protobuf.load(
  new URL('../../shared/transport/query-stream.proto', import.meta.url).pathname
)
const Frame = schema.lookupType('observed.query.v1.Frame')
const snapshotId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'

for (const stored of [false, true]) {
  test(
    `dashboard table scrolls every row without pagination (${stored ? 'stored stream' : 'JSON'})`,
    { timeout: 60000 },
    async () => {
      const browser = await chromium.launch(launchOptions)

      try {
        const dashboard = structuredClone(state.dashboard)
        dashboard.panels = [
          {
            ...dashboard.panels[0],
            type: 'table',
            query: 'table-scroll'
          }
        ]
        const app = await fixture(browser, dashboard)
        let executions = 0
        const pages = []
        const count = 10000
        const rows = (start, size) =>
          Array.from({ length: Math.max(0, Math.min(size, count - start)) }, (_, index) => ({
            sample: 'sensor-' + (start + index),
            value: start + index
          }))
        await app.page.context().route('**/api/queries', (route) => {
          executions++

          if (!stored) {
            return fulfillApi(route, {
              json: {
                columns: ['sample', 'value'],
                rows: rows(0, count),
                duration: 0,
                truncated: false
              }
            })
          }

          const frame = {
            version: 1,
            columns: ['value'],
            rows: [{ cells: [{ number: 1 }] }],
            rowCount: count,
            complete: true,
            replace: true,
            overviewJson: JSON.stringify({
              complete: true,
              rowCount: count,
              snapshotId,
              series: []
            })
          }

          return route.fulfill({
            contentType: 'application/vnd.observed.query.overview.v1+protobuf',
            body: Buffer.from(Frame.encodeDelimited(frame).finish())
          })
        })
        await app.page.context().route('**/api/queries/results/*', async (route) => {
          const url = new URL(route.request().url())
          const page = Number(url.searchParams.get('page'))
          const limit = Number(url.searchParams.get('limit'))
          pages.push(page)
          assert.equal(limit, 100)
          await new Promise(resolve => setTimeout(resolve, page % 2 ? 25 : 5))

          return fulfillApi(route, {
            json: {
              columns: ['sample', 'value'],
              rows: rows((page - 1) * limit, limit),
              duration: 0,
              truncated: false,
              pagination: {
                page,
                limit,
                total: count
              }
            }
          })
        })
        await app.page.reload()
        const panel = app.page.locator('[data-panel-snapshot]').first()
        const scroll = panel.locator('.visualization-table')
        await panel.getByText('sensor-0', { exact: true }).waitFor()
        assert.equal(await panel.getByRole('navigation', { name: /pagination/i }).count(), 0)
        assert.equal(await panel.locator('button[aria-label*="page"]').count(), 0)
        assert.ok((await panel.locator('tbody tr[data-slot="tr"]').count()) < 100)
        await scroll.evaluate((element) => {
          element.scrollTop = element.scrollHeight
        })
        await panel.getByText('sensor-9999', { exact: true }).waitFor()
        const lastRow = await panel.getByText('sensor-9999', { exact: true }).boundingBox()
        const frame = await scroll.boundingBox()
        assert.ok(lastRow.y + lastRow.height <= frame.y + frame.height + 2)
        await panel.screenshot({
          path: '/tmp/observed-table-scroll-' + (stored ? 'stored' : 'json') + '.png'
        })
        await scroll.evaluate((element) => {
          element.scrollTop = element.scrollHeight / 2
        })
        await app.page.waitForFunction(() =>
          [...document.querySelectorAll('[data-panel-snapshot] tbody tr[data-slot="tr"]')].some(
            row => /sensor-50\d\d/.test(row.textContent)
          )
        )
        await scroll.evaluate((element) => {
          element.scrollTop = 0
        })
        await panel.getByText('sensor-0', { exact: true }).waitFor()
        assert.equal(executions, 1, 'Scrolling must not execute a source query')
        assert.ok((await panel.locator('tbody tr[data-slot="tr"]').count()) < 100)

        if (stored) {
          assert.ok(pages.length < 15)
          assert.ok(pages.includes(100))
        }

        await app.page.setViewportSize({
          width: 390,
          height: 900
        })
        await panel.getByText('sensor-0', { exact: true }).waitFor()
        assert.ok(
          await app.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)
        )
        assert.deepEqual(app.issues, [])
      } finally {
        await browser.close()
      }
    }
  )
}
