import { fulfillApi } from './support/api-fixture.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { baseUrl, launchOptions } from './environment.mjs'
import { state } from './fixtures.mjs'

test(
  'custom date pickers preserve seconds and the application zone across desktop and mobile',
  { timeout: 120000 },
  async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      const context = await browser.newContext({
        timezoneId: 'America/Los_Angeles',
        viewport: {
          width: 1440,
          height: 900
        }
      })
      let request
      const errors = []
      await context.route('**/api/**', (route) => {
        const path = new URL(route.request().url()).pathname
          .replace('/api/', '')
          .replace(/^(data-sources|dashboard-folders)\/options$/, '$1')

        if (path === 'auth/time-zone') {
          return fulfillApi(route, { json: { timeZone: 'Asia/Jakarta' } })
        }

        if (path === 'auth/session') {
          return fulfillApi(route, {
            json: {
              user: {
                id: crypto.randomUUID(),
                name: 'Analyst',
                role: 'admin',
                enabled: true
              },
              canRefresh: false
            }
          })
        }

        if (path === 'dashboards') {
          return fulfillApi(route, { json: [state.dashboard] })
        }

        if (path === 'dashboards/' + state.dashboard.id) {
          return fulfillApi(route, { json: state.dashboard })
        }

        if (path === 'data-sources') {
          return fulfillApi(route, { json: [state.source] })
        }

        if (path === 'notifications') {
          return fulfillApi(route, {
            json: {
              items: [],
              events: [],
              cursor: '0'
            }
          })
        }

        if (path === 'queries') {
          request = route.request().postDataJSON()

          return fulfillApi(route, {
            json: {
              rows: [],
              columns: [],
              duration: 0,
              truncated: false
            }
          })
        }

        return fulfillApi(route, { json: [] })
      })
      const page = await context.newPage()
      page.on('pageerror', error => errors.push(error.message))

      async function setDateTime(label, values) {
        const field = page.getByRole('group', {
          name: label,
          exact: true
        })

        for (const [part, value] of Object.entries(values)) {
          const segment = field.locator('[data-segment="' + part + '"]')
          await segment.click()
          await segment.pressSequentially(value)
        }
      }

      for (const width of [1440, 390, 320]) {
        await page.setViewportSize({
          width,
          height: 900
        })
        await page.goto(baseUrl + '/dashboards/' + state.dashboard.id)
        await page
          .getByRole('button', {
            name: 'Time range',
            exact: true
          })
          .click()
        await page.getByText('Time zone · Asia/Jakarta', { exact: true }).waitFor()
        assert.equal(
          await page.locator('input[type="datetime-local"]:not([aria-hidden="true"])').count(),
          0
        )
        await setDateTime('From', {
          year: '2026',
          month: '11',
          day: '25',
          hour: '08',
          minute: '00',
          second: '23'
        })
        await setDateTime('To', {
          year: '2026',
          month: '11',
          day: '25',
          hour: '09',
          minute: '00',
          second: '45'
        })
        await page
          .getByRole('button', {
            name: 'Choose from date and time',
            exact: true
          })
          .click()
        const day = page.locator('[data-value="2026-11-24"]').first()
        await day.waitFor()

        if (width === 1440) {
          await page.keyboard.press('Escape')
          await day.waitFor({ state: 'hidden' })
          await page
            .getByRole('button', {
              name: 'Apply time range',
              exact: true
            })
            .waitFor()
          await page
            .getByRole('button', {
              name: 'Choose from date and time',
              exact: true
            })
            .click()
          await day.waitFor()
        }

        const calendar = day.locator('xpath=ancestor::*[@data-slot="content"][1]')
        const bounds = await calendar.boundingBox()
        assert.ok(
          bounds.x >= 0 && bounds.x + bounds.width <= width + 1,
          'Calendar overflow at ' + width
        )
        await page.screenshot({ path: '/tmp/observed-custom-date-picker-' + width + '.png' })
        await day.click()
        const apply = page.getByRole('button', {
          name: 'Apply time range',
          exact: true
        })
        await apply.waitFor()
        assert.equal(
          await page
            .getByRole('group', {
              name: 'From',
              exact: true
            })
            .locator('[data-segment="second"]')
            .getAttribute('aria-valuenow'),
          '23'
        )

        for (const [label, value] of [
          ['Hour', '10'],
          ['Minute', '06'],
          ['Second', '07']
        ]) {
          await page
            .getByRole('combobox', {
              name: label,
              exact: true
            })
            .click()
          await page
            .getByRole('option', {
              name: value,
              exact: true
            })
            .click()
        }

        await page
          .getByRole('button', {
            name: 'Done',
            exact: true
          })
          .click()
        const query = page.waitForResponse(response => response.url().endsWith('/api/queries'))
        await apply.click()
        await query
        assert.equal(request.from, '2026-11-24T03:06:07.000Z')
        assert.equal(request.to, '2026-11-25T02:00:45.000Z')
        await page
          .getByRole('button', {
            name: 'Time range',
            exact: true
          })
          .click()
        const from = page.getByRole('group', {
          name: 'From',
          exact: true
        })
        assert.equal(await from.locator('[data-segment="day"]').getAttribute('aria-valuenow'), '24')
        assert.equal(
          await from.locator('[data-segment="hour"]').getAttribute('aria-valuenow'),
          '10'
        )
        assert.equal(
          await from.locator('[data-segment="second"]').getAttribute('aria-valuenow'),
          '7'
        )

        if (width === 1440) {
          await setDateTime('To', { year: '2024' })
          await apply.click()
          await page
            .getByText(
              'Select valid times in the configured time zone, with the start before the end.',
              { exact: true }
            )
            .waitFor()
          await setDateTime('To', { year: '2028' })
          const longRangeQuery = page.waitForResponse(response =>
            response.url().endsWith('/api/queries')
          )
          await apply.click()
          await longRangeQuery
          assert.equal(request.from, '2026-11-24T03:06:07.000Z')
          assert.equal(request.to, '2028-11-25T02:00:45.000Z')
          assert.ok(Date.parse(request.to) - Date.parse(request.from) > 366 * 86400000)
          await page
            .getByRole('button', {
              name: 'Time range',
              exact: true
            })
            .click()
          const relativeQuery = page.waitForResponse(response =>
            response.url().endsWith('/api/queries')
          )
          await page
            .getByRole('button', {
              name: 'Last hour',
              exact: true
            })
            .click()
          await relativeQuery
          assert.equal(request.from, undefined)
          assert.equal(request.to, undefined)
          assert.equal(request.range, '1h')
        }

        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
      }

      assert.deepEqual(errors, [])
    } finally {
      await browser.close()
    }
  }
)
