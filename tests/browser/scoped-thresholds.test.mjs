import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { launchOptions } from './environment.mjs'
import { fixture, openEditor, choose } from './support/panel-editor.mjs'
import { mockMapTiles } from './support/map-tiles.mjs'
import { state } from './fixtures.mjs'

const exact = name => ({
  name,
  exact: true
})

async function save(page, editor) {
  await editor.getByRole('button', exact('Apply panel')).click()
  await editor.waitFor({ state: 'hidden' })
  await page.getByRole('button', exact('Save dashboard')).click()
  await page.getByRole('button', exact('Edit dashboard')).waitFor()
}

test(
  'markers edit independent thresholds, return to inheritance, and keep limits across image and OSM modes',
  { timeout: 120000 },
  async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      const definition = structuredClone(state.dashboard)
      const panel = definition.panels[0]
      definition.panels = [panel]
      panel.type = 'sensor-map'
      panel.options = {
        ...panel.options,
        mapMode: 'image',
        imageSource: 'https://example.test/scoped-plan.png',
        colorMode: 'thresholds',
        color: '#00ff00',
        thresholds: [
          {
            value: 100,
            operator: 'gte',
            color: '#ff0000'
          }
        ],
        sensorMarkers: [
          {
            id: 'f078e513-0ee4-44cf-80f3-498dd9584647',
            label: 'North',
            series: 'value',
            x: 20,
            y: 50,
            latitude: -7,
            longitude: 110
          },
          {
            id: 'a2822986-4458-4dc7-93b1-dc953668fca4',
            label: 'South',
            series: 'value',
            x: 80,
            y: 50,
            latitude: -7.001,
            longitude: 110.001
          }
        ]
      }
      const app = await fixture(browser, definition, [20, 50], undefined, context =>
        context.route('https://example.test/scoped-plan.png', route =>
          route.fulfill({
            contentType: 'image/svg+xml',
            body: '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="300"><rect width="600" height="300" fill="#e2e8f0"/></svg>'
          })
        )
      )
      const { page } = app
      await mockMapTiles(page)
      let editor = await openEditor(page, false)
      await editor.getByRole('button', exact('North')).click()
      await editor.getByRole('switch', exact('Use default thresholds')).click()
      await editor.getByRole('spinbutton', exact('Threshold 1 value')).fill('30')
      const marker = name => editor.getByRole('button', { name: new RegExp('^' + name + ': 50') })
      assert.match(
        await marker('North').locator('span').first().getAttribute('style'),
        /255, 0, 0|#ff0000/
      )
      assert.match(
        await marker('South').locator('span').first().getAttribute('style'),
        /0, 255, 0|#00ff00/
      )
      await page.screenshot({ path: '/tmp/observed-marker-thresholds.png' })
      await save(page, editor)
      assert.equal(
        app.saved().panels[0].options.sensorMarkers[0].thresholdOverride.thresholds[0].value,
        30
      )
      assert.equal(app.saved().panels[0].options.sensorMarkers[1].thresholdOverride, undefined)
      await page.getByRole('button', exact('Edit dashboard')).click()
      editor = await openEditor(page, false)
      await editor.getByRole('button', exact('North')).click()
      assert.equal(
        await editor.getByRole('spinbutton', exact('Threshold 1 value')).inputValue(),
        '30'
      )
      await choose(page, editor.getByRole('combobox', exact('Map background')), 'OpenStreetMap')
      await editor.getByRole('button', { name: /^North: 50/ }).waitFor()
      await editor.getByRole('switch', exact('Use default thresholds')).click()
      assert.match(
        await marker('North').locator('span').first().getAttribute('style'),
        /0, 255, 0|#00ff00/
      )
      await save(page, editor)
      assert.equal(app.saved().panels[0].options.sensorMarkers[0].thresholdOverride, undefined)
      assert.equal(app.saved().panels[0].options.mapMode, 'openstreetmap')
      assert.deepEqual(app.issues, [])
    } finally {
      await browser.close()
    }
  }
)

test(
  'time-series separates query identity colors from per-query reference limits and persists duplicated scopes',
  { timeout: 120000 },
  async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      const definition = structuredClone(state.dashboard)
      const panel = definition.panels[0]
      definition.panels = [panel]
      panel.type = 'line'
      panel.additionalQueries = [panel.query]
      panel.options = {
        ...panel.options,
        colorMode: 'palette',
        queryAliases: {
          0: 'North',
          1: 'South'
        },
        queryColors: {
          0: '#00ff00',
          1: '#0000ff'
        },
        thresholdDisplay: 'off',
        min: 0,
        max: 100,
        thresholds: [
          {
            value: 60,
            operator: 'gt',
            color: '#ff0000'
          }
        ]
      }
      const app = await fixture(browser, definition)
      const { page } = app
      const editor = await openEditor(page)
      await choose(
        page,
        editor.getByRole('combobox', exact('Threshold settings for')),
        'Query B · South'
      )
      await editor.getByRole('switch', exact('Use default thresholds')).click()
      await choose(
        page,
        editor.getByRole('combobox', exact('Threshold display')),
        'Reference lines'
      )
      await editor.getByRole('spinbutton', exact('Threshold 1 value')).fill('80')
      await page.waitForTimeout(500)
      const plot = editor.locator('.chart-plot').first()
      const redPixels = await plot.evaluate(element =>
        [...element.querySelectorAll('canvas')].reduce((count, canvas) => {
          const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data

          for (let index = 0; index < data.length; index += 4) {
            if (
              data[index] > 180
              && data[index + 1] < 90
              && data[index + 2] < 90
              && data[index + 3] > 100
            ) {
              count++
            }
          }

          return count
        }, 0)
      )
      assert.ok(redPixels > 20, 'Reference limit must render on the canvas')
      await page.screenshot({ path: '/tmp/observed-query-thresholds.png' })
      await editor.getByRole('button', exact('Duplicate query B')).click()
      await editor.getByRole('button', exact('Remove query A')).click()
      await save(page, editor)
      const options = app.saved().panels[0].options
      assert.equal(options.colorMode, 'palette')
      assert.deepEqual(options.queryColors, {
        0: '#0000ff',
        1: '#0000ff'
      })
      assert.equal(options.queryThresholds[0].thresholds[0].value, 80)
      assert.equal(options.queryThresholds[1].thresholdDisplay, 'lines')
      assert.deepEqual(app.issues, [])
    } finally {
      await browser.close()
    }
  }
)

test(
  'table columns use their own rules without duplicate unit controls or a summary calculation',
  { timeout: 90000 },
  async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      const definition = structuredClone(state.dashboard)
      definition.panels = [definition.panels[0]]
      definition.panels[0].type = 'table'
      definition.panels[0].options = {
        ...definition.panels[0].options,
        tableCellMode: 'color-text',
        colorMode: 'thresholds',
        color: '#00ff00',
        thresholds: [
          {
            value: 100,
            operator: 'gte',
            color: '#ff0000'
          }
        ]
      }
      const app = await fixture(browser, definition, [20, 50])
      const { page } = app
      const editor = await openEditor(page, false)
      await editor.getByRole('tab', exact('Field settings')).click()
      await choose(page, editor.getByRole('button', exact('Field to customize')), 'value')
      await editor.getByRole('switch', exact('Use default thresholds')).click()
      await editor.getByRole('spinbutton', exact('Threshold 1 value')).fill('30')
      assert.equal(await editor.getByRole('combobox', exact('Calculation')).count(), 0)
      await save(page, editor)
      assert.equal(
        app.saved().panels[0].options.fieldOptions.value.thresholdOverride.thresholds[0].value,
        30
      )
      const cell = page.locator('[data-panel-snapshot]').getByRole('cell', exact('50'))
      await cell.waitFor()
      assert.equal(
        await cell
          .locator('span')
          .first()
          .evaluate(element => getComputedStyle(element).color),
        'rgb(255, 0, 0)'
      )
      assert.deepEqual(app.issues, [])
    } finally {
      await browser.close()
    }
  }
)
