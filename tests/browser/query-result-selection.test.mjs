import { test } from 'node:test'
import assert from 'node:assert/strict'
import protobuf from 'protobufjs'
import { chromium } from 'playwright-core'
import { launchOptions } from './environment.mjs'
import { fixture } from './support/panel-editor.mjs'
import { fulfillApi } from './support/api-fixture.mjs'
import { state } from './fixtures.mjs'

const root = await protobuf.load(
  new URL('../../shared/transport/query-stream.proto', import.meta.url).pathname
)
const Frame = root.lookupType('observed.query.v1.Frame')
const ids = [
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
]

test(
  'stored tables and inspector retain original query labels and selection when an earlier query recovers',
  { timeout: 60000 },
  async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      const dashboard = structuredClone(state.dashboard)
      dashboard.panels = [
        {
          ...dashboard.panels[0],
          type: 'table',
          query: 'first',
          additionalQueries: ['second', 'third']
        }
      ]
      const app = await fixture(browser, dashboard)
      const context = app.page.context()
      let recovered = false
      await context.route('**/api/queries', async (route) => {
        const index = ['first', 'second', 'third'].indexOf(route.request().postDataJSON().query)
        const frame =
          !recovered && index === 0
            ? {
                version: 1,
                error: 'Synthetic query unavailable',
                status: 502
              }
            : {
                version: 1,
                columns: ['value'],
                rows: [{ cells: [{ number: (index + 1) * 101 }] }],
                complete: true,
                rowCount: 1,
                replace: true,
                overviewJson: JSON.stringify({
                  complete: true,
                  rowCount: 1,
                  snapshotId: ids[index],
                  series: []
                })
              }

        return route.fulfill({
          contentType: 'application/vnd.observed.query.overview.v1+protobuf',
          body: Buffer.from(Frame.encodeDelimited(frame).finish())
        })
      })
      await context.route('**/api/queries/results/*', (route) => {
        const id = new URL(route.request().url()).pathname.split('/').at(-1)
        const index = ids.indexOf(id)

        return fulfillApi(route, {
          json: {
            columns: ['value'],
            rows: [{ value: (index + 1) * 101 }],
            duration: 0,
            truncated: false,
            pagination: {
              page: 1,
              limit: 100,
              total: 1
            }
          }
        })
      })
      await app.page.reload()
      const section = app.page.locator('[data-panel-snapshot]').first()
      await section.getByRole('table').getByText('202', { exact: true }).waitFor()
      const select = section.getByRole('combobox').first()
      await select.click()
      assert.deepEqual(await app.page.getByRole('option').allTextContents(), ['Query B', 'Query C'])
      await app.page
        .getByRole('option', {
          name: 'Query C',
          exact: true
        })
        .click()
      await section.getByRole('table').getByText('303', { exact: true }).waitFor()
      recovered = true
      await app.page
        .getByRole('button', {
          name: 'Refresh panels',
          exact: true
        })
        .click()
      await app.page.waitForFunction(
        () => !document.querySelector('[data-snapshot-loading="true"]')
      )
      await section.getByRole('table').getByText('303', { exact: true }).waitFor()
      await section.locator('.panel-menu').click()
      await app.page
        .getByRole('menuitem', {
          name: 'Query inspector',
          exact: true
        })
        .click()
      const inspector = app.page.getByRole('dialog', {
        name: 'Query inspector',
        exact: true
      })
      await inspector
        .getByRole('tab', {
          name: 'Data',
          exact: true
        })
        .click()
      await inspector.getByRole('combobox').click()
      await app.page
        .getByRole('option', {
          name: 'Query C',
          exact: true
        })
        .click()
      await inspector.getByRole('table').getByText('303', { exact: true }).waitFor()
      assert.deepEqual(app.issues, [])
    } finally {
      await browser.close()
    }
  }
)
