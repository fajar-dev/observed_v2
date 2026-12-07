import { fulfillApi } from './support/api-fixture.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { chromium } from 'playwright-core'
import { launchOptions } from './environment.mjs'
import { state } from './fixtures.mjs'
import { fixture, openEditor, choose } from './support/panel-editor.mjs'

test(
  'shared query code editor switches Flux/InfluxQL highlighting without losing text and runs with the keyboard',
  { timeout: 90000 },
  async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      const definition = structuredClone(state.dashboard)
      definition.refresh = 0
      const view = await fixture(browser, definition)
      const { page } = view
      const flux = {
        ...state.source,
        name: 'Flux source'
      }
      const influxql = {
        ...state.source,
        id: randomUUID(),
        name: 'InfluxQL source',
        queryLanguage: 'influxql'
      }
      await page.route(
        url => ['/api/data-sources', '/api/data-sources/options'].includes(url.pathname),
        route => fulfillApi(route, { json: [flux, influxql] })
      )
      await page.reload()
      await page
        .getByRole('button', {
          name: 'Edit dashboard',
          exact: true
        })
        .click()
      const editor = await openEditor(page, false)
      const query = editor.getByRole('textbox', {
        name: 'Query',
        exact: true
      })
      await query.waitFor()
      assert.equal(await query.getAttribute('contenteditable'), 'true')
      const fluxText = 'from(bucket: "sensors") |> range(start: -1h)'
      await query.fill(fluxText)
      await choose(
        page,
        editor.getByRole('combobox', {
          name: 'Panel data source',
          exact: true
        }),
        'InfluxQL source'
      )
      assert.equal(await query.innerText(), fluxText)
      const sql = 'SELECT mean("strain") FROM "sensors" WHERE $timeFilter AND "strain" > 25.5'
      await query.fill(sql)
      await page.waitForTimeout(1000)
      const count = view.queryCount()
      const request = page.waitForRequest(
        request => request.url().endsWith('/queries') && request.postDataJSON()?.query === sql
      )
      await query.press('ControlOrMeta+Enter')
      await request
      assert.ok(view.queryCount() > count)
      const colors = await query
        .locator('span')
        .evaluateAll(elements =>
          Object.fromEntries(
            elements.map(element => [element.textContent, getComputedStyle(element).color])
          )
        )
      assert.ok(colors.SELECT)
      assert.ok(colors['25.5'])
      assert.notEqual(colors.SELECT, colors['25.5'])
      await choose(
        page,
        editor.getByRole('combobox', {
          name: 'Panel data source',
          exact: true
        }),
        'Flux source'
      )
      assert.equal(await query.innerText(), sql)
      await query.fill(fluxText)

      await query.getByText('from', { exact: true }).waitFor()

      for (const dark of [false, true]) {
        await page.evaluate(dark => document.documentElement.classList.toggle('dark', dark), dark)
        const styles = await query
          .locator('span')
          .evaluateAll(elements =>
            Object.fromEntries(
              elements.map(element => [element.textContent, getComputedStyle(element).color])
            )
          )
        assert.ok(styles.from)
        assert.ok(styles['"sensors"'])
        assert.notEqual(styles.from, styles['"sensors"'])
      }

      await page.setViewportSize({
        width: 390,
        height: 844
      })
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await editor
        .getByRole('button', {
          name: 'Apply panel',
          exact: true
        })
        .click()
      await editor.waitFor({ state: 'hidden' })
      await page
        .getByRole('button', {
          name: 'Save dashboard',
          exact: true
        })
        .click()
      await page
        .getByRole('button', {
          name: 'Edit dashboard',
          exact: true
        })
        .waitFor()
      assert.equal(view.saved().panels[0].query, fluxText)
      assert.deepEqual(view.issues, [])
    } finally {
      await browser.close()
    }
  }
)
