import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { launchOptions } from './environment.mjs'
import { state } from './fixtures.mjs'
import { fixture, openEditor } from './support/panel-editor.mjs'

const exact = name => ({
  name,
  exact: true
})

test(
  'wrapped marker labels align controls and actions at desktop and mobile widths',
  { timeout: 120000 },
  async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      const dashboard = structuredClone(state.dashboard)
      const panel = dashboard.panels[0]
      panel.type = 'sensor-map'
      panel.options.imageSource =
        'data:image/png;base64,'
        + readFileSync(new URL('../../public/icons/icon_192x192.png', import.meta.url)).toString(
          'base64'
        )
      panel.options.sensorMarkers = [
        {
          id: randomUUID(),
          label: 'SG-01 · B',
          series: 'value',
          x: 24,
          y: 49,
          shape: 'diamond'
        }
      ]
      const view = await fixture(browser, dashboard)
      const { page, issues } = view
      const editor = await openEditor(page, false)
      await editor.getByRole('button', exact('SG-01 · B')).click()

      for (const width of [1600, 1024, 390, 320]) {
        await page.setViewportSize({
          width,
          height: 1000
        })

        if (width < 1024) {
          await editor.getByRole('tab', exact('Appearance')).click()
        }

        const horizontal = editor.getByRole('spinbutton', exact('Horizontal position (%)'))
        const vertical = editor.getByRole('spinbutton', exact('Vertical position (%)'))
        await horizontal.scrollIntoViewIfNeeded()
        const [x, y] = await Promise.all([horizontal.boundingBox(), vertical.boundingBox()])
        assert.ok(Math.abs(x.y - y.y) < 1, `Input tops differ at ${width}: ${x.y}, ${y.y}`)
        assert.ok(Math.abs(x.width - y.width) < 1)
        const place = editor.getByRole('button', exact('Place on image'))
        const remove = editor.getByRole('button', exact('Remove marker'))
        const [a, b] = await Promise.all([place.boundingBox(), remove.boundingBox()])
        assert.ok(Math.abs(a.y - b.y) < 1)
        assert.ok(Math.abs(a.width - b.width) < 1)
        assert.ok(Math.abs(a.height - b.height) < 1)
        assert.ok(b.x > a.x + a.width, 'Marker actions need a visible gap')
        assert.ok(await place.evaluate(node => node.scrollWidth <= node.clientWidth + 1))
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
      }

      await editor.getByRole('spinbutton', exact('Horizontal position (%)')).fill('36')
      await editor.getByRole('button', exact('Apply panel')).click()
      await editor.waitFor({ state: 'hidden' })
      await page.getByRole('button', exact('Save dashboard')).click()
      await page.getByRole('button', exact('Edit dashboard')).waitFor()
      assert.equal(view.saved().panels[0].options.sensorMarkers[0].x, 36)
      assert.equal(view.saved().panels[0].options.sensorMarkers[0].y, 49)
      assert.deepEqual(issues, [])
    } finally {
      await browser.close()
    }
  }
)
