import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { launchOptions } from './environment.mjs'
import { mockMapTiles } from './support/map-tiles.mjs'
import { state } from './fixtures.mjs'
import { fixture, choose, openEditor } from './support/panel-editor.mjs'

const exact = name => ({
  name,
  exact: true
})

async function save(page) {
  await page.getByRole('button', exact('Save dashboard')).click()
  await page.getByRole('button', exact('Edit dashboard')).waitFor()
}

async function settings(page) {
  await page.getByRole('button', exact('Dashboard actions')).click()
  await page.getByRole('menuitem', exact('Dashboard settings')).click()
  const dialog = page.getByRole('dialog', exact('Dashboard settings'))
  await dialog.getByRole('tab', exact('Appearance')).click()

  return dialog
}

test(
  'visual style gallery, palette, theme, persistence and mobile bounds',
  { timeout: 120000 },
  async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      const view = await fixture(browser, {
        ...structuredClone(state.dashboard),
        refresh: 0
      })
      const { page } = view
      const editor = await openEditor(page, false)
      const gallery = editor.getByRole('region', exact('Browse styles'))
      await gallery.waitFor()
      assert.equal(await page.getByRole('dialog').count(), 1, 'Styles stay inside the panel editor')
      assert.equal(await gallery.getByRole('combobox').count(), 0)
      assert.equal(await gallery.locator('[data-preset]').count(), 7)
      await choose(page, editor.getByRole('combobox', exact('Select visualization')), 'Gauge')
      assert.equal(await gallery.locator('[data-preset]').count(), 5)
      assert.ok(
        (await gallery.locator('[data-preset] svg').first().boundingBox()).height > 40,
        'Style thumbnails must stay visible inside gallery buttons'
      )
      await gallery.locator('[data-preset="gauge-segments"]').click()
      assert.ok(await gallery.isVisible())
      assert.equal(await page.getByRole('dialog').count(), 1)
      assert.equal(
        await gallery.locator('[data-preset="gauge-segments"]').getAttribute('aria-pressed'),
        'true'
      )
      await editor.locator('svg path').first().waitFor()
      assert.equal(
        await editor.getByRole('button', exact('Color palettes')).count(),
        0,
        'Gauge has no palette controls'
      )
      await editor.getByRole('button', exact('Card and background')).click()
      await choose(page, editor.getByRole('combobox', exact('Panel style')), 'Gradient')
      await editor.getByRole('spinbutton', exact('Background opacity')).fill('40')
      await choose(page, editor.getByRole('combobox', exact('Corners')), 'Pill')
      await editor.getByRole('button', exact('Background color')).click()
      await page.locator('[data-color-picker-background]').click({
        position: {
          x: 40,
          y: 40
        }
      })
      await page.keyboard.press('Escape')
      await editor.getByRole('button', exact('Apply panel')).click()
      await editor.waitFor({ state: 'hidden' })
      const dialog = await settings(page)
      await dialog.getByRole('button', exact('Midnight')).click()
      await page.keyboard.press('Escape')
      await dialog.waitFor({ state: 'hidden' })
      await save(page)
      assert.equal(view.saved().appearance.theme, 'midnight')
      assert.equal(view.saved().panels[0].type, 'gauge')
      assert.equal(view.saved().panels[0].options.gaugeStyle, 'segmented')
      assert.equal(view.saved().panels[0].options.palette, undefined)
      assert.equal(view.saved().panels[0].options.surface.style, 'gradient')
      assert.equal(view.saved().panels[0].options.surface.opacity, 40)
      assert.equal(view.saved().panels[0].options.surface.radius, 'pill')
      assert.match(view.saved().panels[0].options.surface.background, /^#[0-9a-f]{6}$/i)
      assert.equal(view.saved().panels[0].query, state.dashboard.panels[0].query)
      await page.reload()
      const canvas = page.locator('[data-dashboard-snapshot]')
      await page.getByRole('button', exact('Edit dashboard')).waitFor()
      assert.equal(
        await canvas.evaluate(node => getComputedStyle(node).backgroundColor),
        'rgb(11, 18, 32)'
      )
      assert.equal(await canvas.locator('svg[role="img"] path').count(), 24)
      assert.equal(
        await canvas
          .locator('[data-panel-snapshot]')
          .first()
          .evaluate(node => getComputedStyle(node).borderRadius),
        '24px'
      )
      const footer = page.locator('[data-application-footer]')
      assert.equal(await footer.count(), 1)
      assert.equal(
        await footer.evaluate(node => getComputedStyle(node).backgroundColor),
        'rgba(0, 0, 0, 0)'
      )
      assert.ok(await footer.evaluate(node => !!node.closest('[data-dashboard-snapshot]')))
      await page.getByRole('button', exact('Kiosk mode')).click()
      assert.equal(await footer.count(), 1)
      assert.ok(await footer.evaluate(node => !!node.closest('[data-dashboard-snapshot]')))
      await page.getByRole('button', exact('Exit kiosk')).click()
      await page.setViewportSize({
        width: 390,
        height: 844
      })
      await page.waitForTimeout(300)
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
      await page.getByRole('button', exact('Edit dashboard')).click()
      const mobileEditor = await openEditor(page, false)
      await mobileEditor.getByRole('tab', exact('Appearance')).click()
      const mobileStyles = mobileEditor.getByRole('region', exact('Browse styles'))
      await mobileStyles.locator('[data-preset="gauge-ring"]').click()
      assert.equal(await page.getByRole('dialog').count(), 1)
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
      await mobileEditor.getByRole('button', exact('Discard')).click()
      assert.deepEqual(view.issues, [])
    } finally {
      await browser.close()
    }
  }
)

test(
  'sensor markers bind live series, click into image coordinates and remain stable after resize',
  { timeout: 120000 },
  async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      const dashboard = structuredClone(state.dashboard)
      dashboard.refresh = 0
      const view = await fixture(browser, dashboard)
      const { page } = view
      await page.route('https://example.test/plan.png', route =>
        route.fulfill({
          contentType: 'image/svg+xml',
          body: '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="300"><rect width="600" height="300" fill="#e2e8f0"/><path d="M0 150H600" stroke="#356f9f"/></svg>'
        })
      )
      await mockMapTiles(page)
      const editor = await openEditor(page, false)
      await choose(page, editor.getByRole('combobox', exact('Select visualization')), 'Sensor map')
      await choose(page, editor.getByRole('combobox', exact('Map background')), 'Image or plan')
      await editor.getByRole('textbox', exact('Image URL')).fill('https://example.test/plan.png')
      await editor.getByRole('button', exact('Add sensor marker')).click()
      const image = editor.getByAltText('Structure sensor plan')
      const position = await image.evaluate((node) => {
        const width = Math.min(
          node.clientWidth,
          (node.clientHeight * node.naturalWidth) / node.naturalHeight
        )

        return {
          x: node.clientWidth / 2 + width * 0.1,
          y: node.clientHeight / 2
        }
      })
      const box = await image.boundingBox()
      await page.mouse.click(box.x + position.x, box.y + position.y)
      await editor.getByRole('button', exact('Apply panel')).click()
      await editor.waitFor({ state: 'hidden' })
      await save(page)
      const marker = view.saved().panels[0].options.sensorMarkers[0]
      assert.ok(marker.series)
      assert.ok(marker.x > 59 && marker.x < 61, JSON.stringify(marker))
      assert.ok(Math.abs(marker.y - 50) < 1)
      const reading = page.locator('[data-panel-snapshot] button').filter({ hasText: '90' })
      await reading.waitFor()
      assert.ok((await reading.getAttribute('style')).includes('50%'))
      await page.setViewportSize({
        width: 390,
        height: 844
      })
      await reading.waitFor()
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
      assert.deepEqual(view.issues, [])
    } finally {
      await browser.close()
    }
  }
)

test(
  'resetting dashboard design clears its visible background image input',
  { timeout: 60000 },
  async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      const view = await fixture(browser, {
        ...structuredClone(state.dashboard),
        refresh: 0
      })
      const { page } = view
      await page.route('https://example.test/plan.png', route =>
        route.fulfill({
          contentType: 'image/svg+xml',
          body: '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="300"><rect width="600" height="300" fill="#e2e8f0"/></svg>'
        })
      )
      const dialog = await settings(page)
      await dialog.getByRole('button', exact('Dashboard background')).click()
      const url = dialog.getByRole('textbox', exact('Image URL'))
      await url.fill('https://example.test/plan.png')
      await dialog.getByRole('button', exact('Reset dashboard design')).click()
      assert.equal(await url.inputValue(), '')
      assert.deepEqual(view.issues, [])
    } finally {
      await browser.close()
    }
  }
)
