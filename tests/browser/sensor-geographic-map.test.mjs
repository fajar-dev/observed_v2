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

test(
  'OpenStreetMap sensor maps place and drag coordinates, save the view and retain readings across reload/mobile',
  { timeout: 120000 },
  async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      const dashboard = structuredClone(state.dashboard)
      dashboard.refresh = 0
      const reading = {
        columns: ['_time', 'value', 'device'],
        rows: [
          {
            _time: new Date().toISOString(),
            value: 90,
            device: 'A'
          }
        ],
        duration: 1,
        truncated: false
      }
      const view = await fixture(browser, dashboard, [], reading)
      const { page } = view
      await mockMapTiles(page)
      const editor = await openEditor(page, false)
      await choose(page, editor.getByRole('combobox', exact('Select visualization')), 'Sensor map')
      const map = editor.locator('[data-sensor-geographic-map]')
      await map.locator('.leaflet-tile-loaded').first().waitFor()
      assert.equal(await editor.getByRole('textbox', exact('Image URL')).count(), 0)
      await editor.getByRole('spinbutton', exact('Map center latitude')).fill('-6.2')
      await editor.getByRole('spinbutton', exact('Map center longitude')).fill('106.816666')
      await editor.getByRole('spinbutton', exact('Initial zoom')).fill('15')
      await editor.getByRole('button', exact('Add sensor marker')).click()
      await editor.getByRole('textbox', exact('Marker label')).fill('Pier A')
      await editor.getByRole('button', exact('Apply panel')).click()
      await page
        .getByText('Place every sensor marker on the map or enter its latitude and longitude.', {
          exact: true
        })
        .waitFor()
      assert.equal(await editor.isVisible(), true)
      await map.getByText('Click the map to place the selected marker', { exact: true }).waitFor()
      const bounds = await map.boundingBox()
      await page.mouse.click(bounds.x + bounds.width * 0.6, bounds.y + bounds.height * 0.65)
      const marker = map.getByRole('button', { name: /^Pier A: 90/ })
      await marker.waitFor()
      const lat = editor.getByRole('spinbutton', exact('Latitude'))
      const lng = editor.getByRole('spinbutton', exact('Longitude'))
      const before = [Number(await lat.inputValue()), Number(await lng.inputValue())]
      assert.ok(before[0] > -7 && before[0] < -6)
      assert.ok(before[1] > 106 && before[1] < 107)
      const box = await marker.boundingBox()
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
      await page.mouse.down()
      await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2 + 20, { steps: 12 })
      await page.mouse.up()
      await page.waitForTimeout(250)
      assert.notDeepEqual([Number(await lat.inputValue()), Number(await lng.inputValue())], before)
      await editor.getByRole('button', exact('Use current map view')).click()
      await editor.getByRole('button', exact('Tile server')).click()
      await editor
        .getByRole('textbox', exact('Tile URL'))
        .fill('https://tiles.example.test/{z}/{x}/{y}.png')
      await editor
        .getByRole('textbox', exact('Additional attribution'))
        .fill('<img src=x onerror=alert(1)> Test provider')
      await map.getByText('<img src=x onerror=alert(1)> Test provider', { exact: false }).waitFor()
      assert.equal(await map.locator('.leaflet-control-attribution img').count(), 0)
      assert.equal(
        await map.locator('a[href="https://www.openstreetmap.org/copyright"]').count(),
        1
      )
      await editor.getByRole('button', exact('Apply panel')).click()
      await editor.waitFor({ state: 'hidden' })
      await page.getByRole('button', exact('Save dashboard')).click()
      await page.getByRole('button', exact('Edit dashboard')).waitFor()
      const saved = view.saved().panels[0].options
      assert.equal(saved.mapMode, 'openstreetmap')
      assert.equal(saved.mapViewport.zoom, 15)
      assert.equal(saved.mapTileUrl, 'https://tiles.example.test/{z}/{x}/{y}.png')
      assert.ok(saved.sensorMarkers[0].latitude !== undefined)
      await page.reload()
      await page
        .locator('[data-sensor-geographic-map]')
        .getByRole('button', { name: /^Pier A: 90/ })
        .waitFor()

      for (const width of [1440, 390, 320]) {
        await page.setViewportSize({
          width,
          height: 900
        })
        const root = page.locator('[data-sensor-geographic-map]')
        await root.getByRole('button', exact('Fit sensor markers')).click()
        await page.waitForTimeout(200)
        const point = await root.getByRole('button', { name: /^Pier A: 90/ }).boundingBox()
        const container = await root.boundingBox()
        assert.ok(
          point.x >= container.x
          && point.x + point.width <= container.x + container.width
          && point.y >= container.y
          && point.y + point.height <= container.y + container.height,
          JSON.stringify({
            width,
            point,
            container
          })
        )
        const size = await root.boundingBox()
        assert.ok(size.width > 100 && size.height > 100)
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
        assert.equal(await root.locator('.leaflet-control-attribution').isVisible(), true)
      }

      assert.equal(await page.locator('.leaflet-marker-draggable').count(), 0)
      reading.rows[0].value = 95
      await page.getByRole('button', exact('Refresh panels')).click()
      await page
        .locator('[data-sensor-geographic-map]')
        .getByRole('button', { name: /^Pier A: 95/ })
        .waitFor()
      const updatedPoint = await page
        .locator('[data-sensor-geographic-map]')
        .getByRole('button', { name: /^Pier A: 95/ })
        .boundingBox()
      const updatedMap = await page.locator('[data-sensor-geographic-map]').boundingBox()
      assert.ok(
        updatedPoint.x >= updatedMap.x
        && updatedPoint.x + updatedPoint.width <= updatedMap.x + updatedMap.width
        && updatedPoint.y >= updatedMap.y
        && updatedPoint.y + updatedPoint.height <= updatedMap.y + updatedMap.height,
        JSON.stringify({
          updatedPoint,
          updatedMap
        })
      )
      await page.screenshot({
        path: '/tmp/observed-leaflet-mobile.png',
        fullPage: true
      })
      assert.deepEqual(view.issues, [])
    } finally {
      await browser.close()
    }
  }
)
