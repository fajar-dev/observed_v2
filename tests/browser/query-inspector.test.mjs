import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { launchOptions } from './environment.mjs'
import { fixture, openEditor } from './support/panel-editor.mjs'
import { state } from './fixtures.mjs'

test('Query inspector uses raw precision for small sensor readings on desktop and mobile', async () => {
  const browser = await chromium.launch(launchOptions)

  try {
    const app = await fixture(
      browser,
      structuredClone(state.dashboard),
      [0.000000035, -0.00012, 1.2345678901234567]
    )
    const { page } = app

    for (const width of [1440, 390]) {
      await page.setViewportSize({
        width,
        height: 1000
      })
      const editor = await openEditor(page, false)
      await editor
        .getByRole('button', {
          name: 'Query inspector',
          exact: true
        })
        .click()
      const inspector = page.getByRole('dialog', {
        name: 'Query inspector',
        exact: true
      })
      await inspector
        .getByRole('tab', {
          name: 'Data',
          exact: true
        })
        .click()
      await inspector.getByText('0.000000035', { exact: true }).waitFor()
      await inspector.getByText('-0.00012', { exact: true }).waitFor()
      await inspector.getByText('1.2345678901234567', { exact: true }).waitFor()
      assert.equal(await inspector.getByRole('table').count(), 1)
      await inspector
        .getByRole('button', {
          name: 'Close',
          exact: true
        })
        .click()
      await editor
        .getByRole('button', {
          name: 'Discard',
          exact: true
        })
        .click()
    }

    assert.deepEqual(app.issues, [])
    await page.context().close()
  } finally {
    await browser.close()
  }
})
