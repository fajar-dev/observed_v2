import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { launchOptions } from './environment.mjs'
import { fixture } from './support/panel-editor.mjs'
import { state } from './fixtures.mjs'

test(
  'line, area and bar tooltips show sensor readings anywhere in the plot in single and multi modes',
  { timeout: 90000 },
  async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      const dashboard = structuredClone(state.dashboard)
      const panel = dashboard.panels[0]
      panel.type = 'line'
      panel.options.tooltipMode = 'single'
      panel.options.fieldOptions = {
        strain: {
          displayName: 'Strain',
          decimals: 6,
          unit: 'suffix:mm'
        },
        temperature: {
          displayName: 'Temperature',
          decimals: 1,
          unit: 'celsius'
        }
      }
      panel.options.legend = false
      dashboard.panels = [panel]
      const now = Date.now()
      const rows = [0, 1, 2].map(index => ({
        _time: new Date(now - (2 - index) * 60000).toISOString(),
        strain: 0.000012,
        temperature: 28
      }))
      const app = await fixture(browser, dashboard, undefined, {
        columns: ['_time', 'strain', 'temperature'],
        rows,
        duration: 1,
        truncated: false
      })

      for (const type of ['line', 'area', 'bar']) {
        for (const mode of ['single', 'multi']) {
          const saved = app.saved().panels[0]
          saved.type = type
          saved.options.tooltipMode = mode
          await app.page.reload()
          const plot = app.page.locator('.chart-plot').first()
          await plot.locator('canvas').first().waitFor()
          const bounds = await plot.boundingBox()
          await app.page.mouse.move(bounds.x + bounds.width * 0.5, bounds.y + bounds.height * 0.75)
          const tooltip = plot
            .getByText(/Strain: /)
            .last()
            .locator('..')
          await tooltip.waitFor({
            state: 'visible',
            timeout: 5000
          })
          const text = await tooltip.innerText()
          assert.match(text, /Strain: 0\.000012 mm/, `${type}/${mode}: ${text}`)

          if (mode === 'multi') {
            assert.match(text, /Temperature: 28/)
          } else {
            assert.doesNotMatch(text, /Temperature:/)
          }

          assert.match(text, /\d{1,2}:\d{2}/, 'Tooltip must include the sample time')
          await app.page.mouse.move(0, 0)
        }
      }

      assert.deepEqual(app.issues, [])
    } finally {
      await browser.close()
    }
  }
)
