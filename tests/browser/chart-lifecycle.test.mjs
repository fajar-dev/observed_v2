import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { launchOptions } from './environment.mjs'
import { fixture } from './support/panel-editor.mjs'
import { state } from './fixtures.mjs'

function dashboard() {
  const value = structuredClone(state.dashboard)
  value.panels = [
    {
      ...value.panels[0],
      type: 'line'
    }
  ]

  return value
}

test('charts wait for measurable containers and render after hidden panels become visible without warnings', async () => {
  const browser = await chromium.launch(launchOptions)

  try {
    const { page, issues } = await fixture(
      browser,
      dashboard(),
      undefined,
      undefined,
      async (context) => {
        await context.addInitScript(() => {
          const hide = () => {
            const style = document.createElement('style')
            style.id = 'test-hidden-chart'
            style.textContent = '.chart-plot { display: none !important; }'
            document.documentElement.append(style)
          }

          if (document.documentElement) {
            hide()
          } else {
            document.addEventListener('DOMContentLoaded', hide, { once: true })
          }
        })
      }
    )
    const plot = page.locator('.chart-plot').first()
    await plot.waitFor({ state: 'attached' })
    await page.waitForTimeout(100)
    assert.equal(await plot.locator('canvas').count(), 0)
    await page.evaluate(() => document.getElementById('test-hidden-chart').remove())
    await plot.locator('canvas').first().waitFor()
    assert.ok(
      await plot
        .locator('canvas')
        .first()
        .evaluate(canvas => canvas.width > 0 && canvas.height > 0)
    )
    assert.deepEqual(issues, [])
  } finally {
    await browser.close()
  }
})

test('worker deserialization failures fall back without hanging the chart or logging browser errors', async () => {
  const browser = await chromium.launch(launchOptions)

  try {
    const { page, issues } = await fixture(
      browser,
      dashboard(),
      undefined,
      undefined,
      async (context) => {
        await context.addInitScript(() => {
          window.workerFailures = 0
          window.Worker = class {
            postMessage() {
              window.workerFailures++
              queueMicrotask(() => this.onmessageerror?.(new MessageEvent('messageerror')))
            }

            terminate() {}
          }
        })
      }
    )
    await page.locator('.chart-plot canvas').first().waitFor()
    assert.ok(await page.evaluate(() => window.workerFailures > 0))
    assert.equal(
      await page.getByText('The chart could not be prepared', { exact: true }).count(),
      0
    )
    assert.deepEqual(issues, [])
  } finally {
    await browser.close()
  }
})

test('invalid chart results show a recoverable error instead of leaving the view stuck or throwing', async () => {
  const browser = await chromium.launch(launchOptions)

  try {
    const result = {
      columns: ['_time', '_value'],
      rows: [null],
      duration: 1,
      truncated: false
    }
    const { page, issues } = await fixture(browser, dashboard(), undefined, result)
    await page.getByText('The chart could not be prepared', { exact: true }).waitFor()
    result.rows = [
      {
        _time: new Date().toISOString(),
        _value: 8
      }
    ]
    await page.reload()
    await page.locator('.chart-plot canvas').first().waitFor()
    assert.equal(
      await page.getByText('The chart could not be prepared', { exact: true }).count(),
      0
    )
    assert.deepEqual(issues, [])
  } finally {
    await browser.close()
  }
})
