import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { launchOptions } from './environment.mjs'
import { state } from './fixtures.mjs'
import { fixture } from './support/panel-editor.mjs'

test('long field help wraps within the viewport and supports focus and touch-sized controls', async () => {
  const browser = await chromium.launch(launchOptions)

  try {
    const dashboard = structuredClone(state.dashboard)
    const note =
      'Sensor installation reference: https://example.test/'
      + 'a'.repeat(320)
      + ' Use the configured engineering unit.'
    dashboard.panels[0].note = note
    const { page, issues } = await fixture(browser, dashboard)
    page.setDefaultTimeout(15000)

    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({
        width,
        height: 1000
      })
      const trigger = page.getByRole('button', {
        name: note,
        exact: true
      })
      await trigger.scrollIntoViewIfNeeded()
      await trigger.focus()
      const tooltip = page.locator('[data-slot="content"]').filter({
        has: page.getByRole('tooltip').filter({ hasText: note })
      })
      await tooltip.waitFor()
      const box = await tooltip.boundingBox()
      assert.ok(box.x >= 0 && box.x + box.width <= width + 1)
      assert.ok(box.width <= 320 && box.height > 30)
      assert.ok(await tooltip.evaluate(element => element.scrollWidth <= element.clientWidth + 1))
      const button = await trigger.boundingBox()
      assert.ok(button.width >= 20 && button.height >= 20)
      await trigger.click()
      await tooltip.waitFor()
      await page.keyboard.press('Escape')
      await tooltip.waitFor({ state: 'hidden' })
      await trigger.blur()
    }

    assert.deepEqual(issues, [])
  } finally {
    await browser.close()
  }
})
