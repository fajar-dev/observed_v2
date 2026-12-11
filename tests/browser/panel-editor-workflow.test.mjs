import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { launchOptions } from './environment.mjs'
import { state } from './fixtures.mjs'
import { fixture, choose, openEditor } from './support/panel-editor.mjs'

const response = {
  columns: ['_time', '_measurement', '_field', '_value', 'device', 'result', 'table'],
  rows: [0, 1, 2].map(index => ({
    _time: new Date(Date.now() - (2 - index) * 60000).toISOString(),
    _measurement: 'structure',
    _field: 'displacement',
    _value: 1.2 + index * 0.1,
    device: 'LDM-01',
    result: '_result',
    table: 0
  })),
  duration: 1,
  truncated: false
}

test(
  'SHMS panel form adapts to each visualization, uses Influx fields, and preserves drag-and-drop geometry',
  { timeout: 120000 },
  async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      const dashboard = structuredClone(state.dashboard)
      dashboard.refresh = 0
      const geometry = {
        span: 7,
        height: 6,
        x: 2,
        y: 0
      }
      Object.assign(dashboard.panels[0], geometry)
      const view = await fixture(browser, dashboard, undefined, response)
      const { page } = view
      const editor = await openEditor(page, false)
      await editor
        .getByRole('combobox', {
          name: 'Select visualization',
          exact: true
        })
        .waitFor()
      assert.equal(await editor.getByText('Panel layout', { exact: true }).count(), 0)
      assert.equal(
        await editor
          .getByRole('textbox', {
            name: 'Query A display name',
            exact: true
          })
          .count(),
        0
      )
      assert.equal(
        await editor
          .getByRole('textbox', {
            name: 'Display name',
            exact: true
          })
          .count(),
        0
      )
      await page.waitForTimeout(1000)
      await page.waitForTimeout(1500)
      const calls = view.queryCount()

      for (const [name, graph, legend, calculation] of [
        ['Time series', true, true, false],
        ['Area chart', true, true, false],
        ['Bar chart', true, true, false],
        ['Metric', false, false, true],
        ['Gauge', false, false, true],
        ['Bar gauge', false, false, true],
        ['Table', false, false, false]
      ]) {
        await choose(
          page,
          editor.getByRole('combobox', {
            name: 'Select visualization',
            exact: true
          }),
          name
        )
        assert.equal(
          await editor
            .getByRole('button', {
              name: 'Graph and axes',
              exact: true
            })
            .count(),
          graph ? 1 : 0,
          name
        )
        assert.equal(
          await editor
            .getByRole('button', {
              name: 'Legend and tooltip',
              exact: true
            })
            .count(),
          legend ? 1 : 0,
          name
        )
        assert.equal(
          await editor
            .getByRole('combobox', {
              name: 'Calculation',
              exact: true
            })
            .count(),
          calculation ? 1 : 0,
          name
        )
      }

      await page.waitForTimeout(1000)
      assert.equal(view.queryCount(), calls, 'Changing visualization must not requery InfluxDB')
      await choose(
        page,
        editor.getByRole('combobox', {
          name: 'Select visualization',
          exact: true
        }),
        'Time series'
      )
      await editor
        .getByRole('tab', {
          name: 'Field settings',
          exact: true
        })
        .click()
      await editor
        .getByRole('button', {
          name: 'Field to customize',
          exact: true
        })
        .click()
      await page
        .getByRole('option', {
          name: 'displacement',
          exact: true
        })
        .waitFor()
      assert.equal(
        await page
          .getByRole('option', {
            name: '_time',
            exact: true
          })
          .count(),
        0
      )
      assert.equal(
        await page
          .getByRole('option', {
            name: 'device',
            exact: true
          })
          .count(),
        0
      )
      await page
        .getByRole('option', {
          name: 'displacement',
          exact: true
        })
        .click()
      assert.equal(
        await editor
          .getByRole('textbox', {
            name: 'Sensor label',
            exact: true
          })
          .count(),
        0
      )
      await editor
        .getByRole('combobox', {
          name: 'Field unit',
          exact: true
        })
        .click()
      await page
        .getByRole('option', {
          name: 'Displacement (mm)',
          exact: true
        })
        .waitFor()
      assert.equal(await page.getByRole('option', { name: /Bytes|Requests|currency/i }).count(), 0)
      await page
        .getByRole('option', {
          name: 'Displacement (mm)',
          exact: true
        })
        .click()
      await editor
        .getByRole('tab', {
          name: 'Queries',
          exact: true
        })
        .click()
      await editor
        .getByRole('textbox', {
          name: 'Query A label',
          exact: true
        })
        .fill('Deck displacement')
      await page.setViewportSize({
        width: 390,
        height: 1000
      })
      await editor
        .getByRole('tab', {
          name: 'Appearance',
          exact: true
        })
        .click()
      await editor
        .getByRole('textbox', {
          name: 'Panel title',
          exact: true
        })
        .waitFor()
      assert.equal(
        await editor
          .getByRole('textbox', {
            name: 'Query A label',
            exact: true
          })
          .isVisible(),
        false
      )
      await editor
        .getByRole('tab', {
          name: 'Data & preview',
          exact: true
        })
        .click()
      assert.equal(
        await editor
          .getByRole('textbox', {
            name: 'Query A label',
            exact: true
          })
          .inputValue(),
        'Deck displacement'
      )
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        true
      )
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
      const saved = view.saved().panels[0]

      for (const [key, value] of Object.entries(geometry)) {
        assert.equal(saved[key], value)
      }

      assert.equal(saved.options.queryAliases['0'], 'Deck displacement')
      assert.equal(saved.options.fieldOptions.displacement.unit, 'suffix:mm')
      assert.deepEqual(view.issues, [])
    } finally {
      await browser.close()
    }
  }
)
