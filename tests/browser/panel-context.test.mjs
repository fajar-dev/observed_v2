import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { launchOptions } from './environment.mjs'
import { state } from './fixtures.mjs'
import { fixture, choose, openEditor } from './support/panel-editor.mjs'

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
  'single-series form hides redundant comparison controls and preserves type-specific customization',
  { timeout: 90000 },
  async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      const definition = structuredClone(state.dashboard)
      definition.panels = [definition.panels[0]]
      definition.panels[0].type = 'line'
      definition.panels[0].additionalQueries = []
      definition.panels[0].options.stacking = 'none'
      const app = await fixture(browser, definition)
      const { page } = app
      const editor = await openEditor(page)
      await editor.getByText('Decimals', { exact: true }).waitFor()
      assert.equal(await editor.getByRole('combobox', exact('Stacking')).count(), 0)
      assert.equal(await editor.getByRole('combobox', exact('Tooltip mode')).count(), 0)
      await editor.getByRole('switch', exact('Show sample points')).click()
      await editor.getByRole('spinbutton', exact('Sample point size')).fill('9')
      await editor.getByRole('switch', exact('Show axes')).click()
      assert.equal(await editor.getByRole('switch', exact('Show grid')).count(), 0)
      assert.equal(await editor.getByRole('textbox', exact('Left axis label')).count(), 0)
      await choose(page, editor.getByRole('combobox', exact('Select visualization')), 'Bar chart')
      assert.equal(await editor.getByRole('spinbutton', exact('Sample point size')).count(), 0)
      await editor.getByRole('spinbutton', exact('Maximum bar width (%)')).fill('35')
      await editor.getByRole('switch', exact('Show values above bars')).click()
      await save(page, editor)
      assert.equal(app.saved().panels[0].options.barWidth, 35)
      assert.equal(app.saved().panels[0].options.barShowValues, true)
      assert.equal(app.saved().panels[0].options.pointSize, undefined)
      assert.deepEqual(app.issues, [])
    } finally {
      await browser.close()
    }
  }
)

test(
  'palette has one owner and operator priorities, query colors and inheritance persist independently',
  { timeout: 120000 },
  async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      const definition = structuredClone(state.dashboard)
      const panel = definition.panels[0]
      definition.panels = [panel]
      definition.appearance = {
        theme: 'paper',
        palette: ['#00ff00', '#0000ff']
      }
      panel.type = 'area'
      panel.title = 'Deck strain'
      panel.query =
        'from(bucket: "sensor_data")\n  |> range(start: v.timeRangeStart, stop: v.timeRangeStop)\n  |> filter(fn: (r) => r.channel == "SG-01")'
      panel.additionalQueries = [panel.query.replace('SG-01', 'SG-02')]
      panel.options = {
        ...panel.options,
        colorMode: 'palette',
        unit: 'suffix:µε',
        queryAliases: {
          0: 'North',
          1: 'South'
        },
        queryColors: {
          0: '#ffff00',
          1: '#ff0000'
        },
        thresholds: [
          {
            operator: 'gt',
            value: 80,
            color: '#ff0000'
          },
          {
            operator: 'gte',
            value: 60,
            color: '#ffff00'
          }
        ]
      }
      const app = await fixture(browser, definition)
      const { page } = app
      let editor = await openEditor(page)
      assert.equal(await editor.getByRole('button', exact('Color palettes')).count(), 0)
      await editor.getByRole('button', exact('Color for query A')).waitFor()
      await editor.getByRole('button', exact('Color for query B')).waitFor()
      await page.screenshot({ path: '/tmp/observed-panel-palette-editor.png' })
      assert.equal(
        await editor
          .getByRole('switch', exact('Use a palette for this panel only'))
          .getAttribute('aria-checked'),
        'false'
      )
      await editor.getByRole('switch', exact('Use a palette for this panel only')).click()
      await editor.getByRole('button', exact('Sunset')).click()
      await choose(
        page,
        editor.getByRole('combobox', exact('Area fill style')),
        'Fade to transparent'
      )
      await choose(
        page,
        editor.getByRole('combobox', exact('Threshold display')),
        'Color line and area segments'
      )
      await choose(
        page,
        editor.getByRole('combobox', exact('Threshold 1 comparison')),
        '> Greater than'
      )
      await editor.getByRole('button', exact('Move threshold 2 up')).click()
      assert.equal(
        await editor.getByRole('combobox', exact('Threshold 1 comparison')).innerText(),
        '≥ Greater than or equal to'
      )
      await page.screenshot({ path: '/tmp/observed-panel-operator-editor.png' })
      await save(page, editor)
      let options = app.saved().panels[0].options
      assert.deepEqual(
        options.thresholds.map(rule => [rule.operator, rule.value]),
        [
          ['gte', 60],
          ['gt', 80]
        ]
      )
      assert.deepEqual(options.queryColors, {
        0: '#ffff00',
        1: '#ff0000'
      })
      assert.equal(options.areaFill, 'gradient')
      assert.equal(options.palette[0], '#f97316')
      assert.deepEqual(app.saved().appearance.palette, ['#00ff00', '#0000ff'])
      await page.getByRole('button', exact('Edit dashboard')).click()
      editor = await openEditor(page)
      await choose(page, editor.getByRole('combobox', exact('Threshold display')), 'Off')
      await editor.getByRole('switch', exact('Use a palette for this panel only')).click()
      await editor.getByRole('button', exact('Duplicate query B')).click()
      await editor.getByRole('button', exact('Remove query A')).click()
      await save(page, editor)
      options = app.saved().panels[0].options
      assert.equal(options.palette, undefined)
      assert.deepEqual(options.queryColors, {
        0: '#ff0000',
        1: '#ff0000'
      })
      assert.deepEqual(options.queryAliases, {
        0: 'South',
        1: 'South'
      })
      assert.deepEqual(
        options.thresholds.map(rule => [rule.operator, rule.value]),
        [
          ['gte', 60],
          ['gt', 80]
        ]
      )
      assert.deepEqual(app.issues, [])
    } finally {
      await browser.close()
    }
  }
)
