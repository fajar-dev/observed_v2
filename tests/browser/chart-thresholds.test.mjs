import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { launchOptions } from './environment.mjs'
import { state } from './fixtures.mjs'
import { fixture, openEditor, choose } from './support/panel-editor.mjs'

const countColors = plot =>
  plot.evaluate((element) => {
    const counts = [0, 0, 0]

    for (const canvas of element.querySelectorAll('canvas')) {
      const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data

      for (let i = 0; i < data.length; i += 4) {
        const [r, g, b, a] = data.slice(i, i + 4)

        if (a < 100 || b > 80) {
          continue
        }

        if (r < 80 && g > 180) {
          counts[0]++
        }

        if (r > 180 && g > 180) {
          counts[1]++
        }

        if (r > 180 && g < 80) {
          counts[2]++
        }
      }
    }

    return counts
  })

test(
  'threshold chart drawings retain three segment colors and query labels survive editing',
  { timeout: 120000 },
  async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      const dashboard = structuredClone(state.dashboard)
      dashboard.refresh = 0
      const panel = dashboard.panels[0]
      panel.type = 'line'
      panel.query = 'SELECT value FROM sensor'
      panel.additionalQueries = []
      panel.options = {
        ...panel.options,
        colorMode: 'thresholds',
        thresholdDisplay: 'segments',
        color: '#00ff00',
        thresholds: [
          {
            value: 60,
            operator: 'gte',
            color: '#ffff00'
          },
          {
            value: 80,
            operator: 'gt',
            color: '#ff0000'
          }
        ],
        min: 0,
        max: 100,
        lineWidth: 4,
        showPoints: false,
        queryAliases: { 0: 'Strain A' }
      }
      dashboard.panels = [panel]
      const app = await fixture(browser, dashboard, [20, 70, 95])
      const { page } = app

      for (const type of ['line', 'area', 'bar']) {
        app.saved().panels[0].type = type
        await page.reload()
        const plot = page.locator('.chart-plot').first()
        await plot.locator('canvas').first().waitFor()
        await page.waitForTimeout(700)
        const counts = await countColors(plot)
        assert.ok(
          counts.every(count => count > 10),
          `${type}: missing threshold colors ${counts}`
        )
      }

      for (const type of ['line', 'area']) {
        const saved = app.saved().panels[0]
        saved.type = type
        saved.options.thresholds = [
          {
            value: 0,
            operator: 'lt',
            color: '#ff0000'
          },
          {
            value: 0,
            operator: 'gte',
            color: '#ff0000'
          }
        ]
        await page.reload()
        const plot = page.locator('.chart-plot').first()
        await plot.locator('canvas').first().waitFor()
        await page.waitForTimeout(400)
        const constant = await countColors(plot)
        assert.ok(
          constant[2] > 10 && constant[0] === 0 && constant[1] === 0,
          `${type}: constant rules must draw red without an empty gradient: ${constant}`
        )
      }

      await page
        .getByRole('button', {
          name: 'Edit dashboard',
          exact: true
        })
        .click()
      const editor = await openEditor(page, false)
      await editor.getByText('Decimals', { exact: true }).waitFor({ state: 'visible' })
      const label = name =>
        editor.getByRole('textbox', {
          name: `Query ${name} label`,
          exact: true
        })
      assert.equal(await label('A').inputValue(), 'Strain A')
      await label('A').fill('North strain')
      await editor
        .getByRole('button', {
          name: 'Duplicate query A',
          exact: true
        })
        .click()
      assert.equal(await label('B').inputValue(), 'North strain')
      await label('B').fill('South strain')
      await editor
        .getByRole('button', {
          name: 'Remove query A',
          exact: true
        })
        .click()
      assert.equal(await label('A').inputValue(), 'South strain')
      await editor
        .getByRole('button', {
          name: 'Colors and thresholds',
          exact: true
        })
        .click()
      await editor.getByText('Threshold 1 value', { exact: true }).waitFor({ state: 'visible' })
      await choose(
        page,
        editor.getByRole('combobox', {
          name: 'Threshold display',
          exact: true
        }),
        'Off'
      )
      await choose(
        page,
        editor.getByRole('combobox', {
          name: 'Series colors',
          exact: true
        }),
        'Fixed color'
      )
      await page.waitForTimeout(500)
      const fixedColors = await countColors(editor.locator('.chart-plot').first())
      assert.ok(
        fixedColors[0] > 10 && fixedColors[1] === 0 && fixedColors[2] === 0,
        `Previous threshold bands must be removed: ${fixedColors}`
      )
      const help = editor.getByRole('button', { name: /Names this query/ })
      await help.focus()
      await page.getByRole('tooltip').waitFor()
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
      assert.deepEqual(app.saved().panels[0].options.queryAliases, { 0: 'South strain' })
      assert.deepEqual(app.issues, [])
    } finally {
      await browser.close()
    }
  }
)
