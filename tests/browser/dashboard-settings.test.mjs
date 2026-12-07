import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { launchOptions } from './environment.mjs'
import { state } from './fixtures.mjs'
import { fixture, choose } from './support/panel-editor.mjs'

test(
  'dashboard settings preserve defaults and sensor variables, and apply advanced JSON with the revision guard',
  { timeout: 90000 },
  async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      const definition = structuredClone(state.dashboard)
      definition.variables = []
      definition.refresh = 0
      const view = await fixture(browser, definition)
      const { page } = view
      await page
        .getByRole('button', {
          name: 'Dashboard actions',
          exact: true
        })
        .click()
      await page
        .getByRole('menuitem', {
          name: 'Dashboard settings',
          exact: true
        })
        .click()
      let settings = page.getByRole('dialog', {
        name: 'Dashboard settings',
        exact: true
      })
      await settings.waitFor()
      assert.equal(
        await settings
          .getByRole('button', {
            name: 'Remove dashboard',
            exact: true
          })
          .count(),
        0
      )
      await settings.getByRole('textbox', { name: /^Dashboard name/ }).fill('Structure A sensors')
      await choose(
        page,
        settings.getByRole('combobox', {
          name: 'Default time range',
          exact: true
        }),
        'Last 6 hours'
      )
      await settings
        .getByRole('tab', {
          name: 'Variables',
          exact: true
        })
        .click()
      await settings
        .getByRole('button', {
          name: 'Add variable',
          exact: true
        })
        .click()
      await settings
        .getByRole('textbox', {
          name: 'Name',
          exact: true
        })
        .waitFor()
      await settings
        .getByRole('textbox', {
          name: 'Values',
          exact: true
        })
        .fill('Sensor-01, Sensor-02')
      await settings
        .getByRole('textbox', {
          name: 'Values',
          exact: true
        })
        .press('Tab')
      await page.setViewportSize({
        width: 390,
        height: 844
      })
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await settings
        .getByRole('button', {
          name: 'Save dashboard',
          exact: true
        })
        .click()
      await settings.waitFor({ state: 'hidden' })
      assert.equal(view.saved().range, '6h')
      assert.equal(view.saved().name, 'Structure A sensors')
      assert.deepEqual(view.saved().variables[0].values, ['Sensor-01', 'Sensor-02'])
      await page.setViewportSize({
        width: 1600,
        height: 1100
      })
      await page
        .getByRole('button', {
          name: 'Dashboard actions',
          exact: true
        })
        .click()
      await page
        .getByRole('menuitem', {
          name: 'Dashboard settings',
          exact: true
        })
        .click()
      settings = page.getByRole('dialog', {
        name: 'Dashboard settings',
        exact: true
      })
      await settings
        .getByRole('tab', {
          name: 'Advanced',
          exact: true
        })
        .click()
      assert.equal(
        await settings
          .getByRole('button', {
            name: 'Save dashboard',
            exact: true
          })
          .count(),
        0
      )
      await settings
        .getByRole('textbox', {
          name: 'Dashboard JSON',
          exact: true
        })
        .fill(
          JSON.stringify({
            ...view.saved(),
            name: 'Advanced structure',
            revision: 999
          })
        )
      await settings
        .getByRole('button', {
          name: 'Apply JSON to draft',
          exact: true
        })
        .click()
      await settings.waitFor({ state: 'hidden' })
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
      assert.equal(view.saved().name, 'Advanced structure')
      assert.equal(view.saved().revision, definition.revision + 2)
      assert.deepEqual(view.issues, [])
    } finally {
      await browser.close()
    }
  }
)
