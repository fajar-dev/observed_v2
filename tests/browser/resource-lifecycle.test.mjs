import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { chromium } from 'playwright-core'
import { baseUrl, launchOptions } from './environment.mjs'
import { fulfillApi } from './support/api-fixture.mjs'
import { state } from './fixtures.mjs'

for (const resource of ['dashboards', 'alert-rules']) {
  test(
    `${resource} supports server-filtered trash, restore and permanent removal in list and mobile cards`,
    { timeout: 120000 },
    async () => {
      const browser = await chromium.launch(launchOptions)

      try {
        const context = await browser.newContext({
          viewport: {
            width: 1440,
            height: 1000
          }
        })
        let record = {
          ...structuredClone(resource === 'dashboards' ? state.dashboard : state.alert),
          name: 'Lifecycle sensor',
          deletedAt: null
        }
        const calls = []
        await context.route('**/api/**', (route) => {
          const request = route.request()
          const url = new URL(request.url())
          const path = url.pathname.replace('/api/', '')

          if (path === 'auth/session') {
            return fulfillApi(route, {
              json: {
                user: {
                  id: randomUUID(),
                  name: 'Editor',
                  email: 'editor@example.test',
                  role: 'editor',
                  enabled: true
                },
                canRefresh: false
              }
            })
          }

          if (path === 'auth/config') {
            return fulfillApi(route, {
              json: {
                setupRequired: false,
                providers: []
              }
            })
          }

          if (path === 'auth/time-zone') {
            return fulfillApi(route, { json: { timeZone: 'UTC' } })
          }

          if (path === 'data-sources/options') {
            return fulfillApi(route, { json: [state.source] })
          }

          if (path === 'alert-hooks/options') {
            return fulfillApi(route, { json: [state.first] })
          }

          if (path === resource) {
            calls.push(url.searchParams.get('lifecycle'))

            return fulfillApi(route, { json: record ? [record] : [] })
          }

          if (record && path === `${resource}/${record.id}` && request.method() === 'DELETE') {
            record.deletedAt = new Date().toISOString()

            return route.fulfill({ status: 204 })
          }

          if (record && path === `${resource}/${record.id}/restore`) {
            record.deletedAt = null
            record.enabled = false

            return route.fulfill({ status: 204 })
          }

          if (record && path === `${resource}/${record.id}/permanent`) {
            assert.ok(record.deletedAt)
            record = undefined

            return route.fulfill({ status: 204 })
          }

          if (path === 'notifications/stream') {
            return fulfillApi(route, {
              contentType: 'text/event-stream',
              body: 'event: notifications\ndata: {"items":[],"events":[],"cursor":"0"}\n\n'
            })
          }

          if (path === 'notifications') {
            return fulfillApi(route, {
              json: {
                items: [],
                cursor: '0'
              }
            })
          }

          return fulfillApi(route, { json: [] })
        })
        const page = await context.newPage()
        const errors = []
        page.on('pageerror', error => errors.push(error.message))
        page.on('console', (message) => {
          if (['error', 'warning'].includes(message.type())) {
            errors.push(message.text())
          }
        })
        await page.goto(baseUrl + (resource === 'dashboards' ? '/dashboards' : '/alerts'))
        const actions = () =>
          page
            .getByRole('button', {
              name: resource === 'dashboards' ? 'Dashboard actions' : 'Alert actions',
              exact: true
            })
            .last()
        await actions().click()
        assert.equal(
          await page
            .getByRole('menuitem', {
              name: 'Delete permanently',
              exact: true
            })
            .count(),
          0
        )
        await page
          .getByRole('menuitem', {
            name: 'Move to Deleted',
            exact: true
          })
          .click()
        await page
          .getByRole('dialog')
          .getByRole('button', {
            name: 'Move to Deleted',
            exact: true
          })
          .click()
        await page
          .getByText('Lifecycle sensor', { exact: true })
          .first()
          .waitFor({ state: 'hidden' })
        const filter = page.getByRole('combobox', {
          name: 'Filter active or deleted items',
          exact: true
        })
        await filter.click()
        await page
          .getByRole('option', {
            name: 'Deleted',
            exact: true
          })
          .click()
        await actions().waitFor()
        await page.screenshot({ path: `/tmp/observed-${resource}-deleted-guide.png` })
        await actions().click()
        assert.equal(
          await page
            .getByRole('menuitem', {
              name: 'Edit alert rule',
              exact: true
            })
            .count(),
          0
        )
        await page
          .getByRole('menuitem', {
            name: 'Restore',
            exact: true
          })
          .click()
        await page
          .getByText('Lifecycle sensor', { exact: true })
          .first()
          .waitFor({ state: 'hidden' })
        await filter.click()
        await page
          .getByRole('option', {
            name: 'Active',
            exact: true
          })
          .click()
        await actions().click()
        await page
          .getByRole('menuitem', {
            name: 'Move to Deleted',
            exact: true
          })
          .click()
        await page
          .getByRole('dialog')
          .getByRole('button', {
            name: 'Move to Deleted',
            exact: true
          })
          .click()
        await page
          .getByText('Lifecycle sensor', { exact: true })
          .first()
          .waitFor({ state: 'hidden' })
        await filter.click()
        await page
          .getByRole('option', {
            name: 'Deleted',
            exact: true
          })
          .click()
        await actions().waitFor()
        await page.screenshot({ path: `/tmp/observed-${resource}-deleted-desktop.png` })
        await page.setViewportSize({
          width: 320,
          height: 900
        })
        await page
          .getByRole('button', {
            name: 'Grid view',
            exact: true
          })
          .click()
        await actions().waitFor()
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
        assert.equal(
          await page
            .getByRole('button', {
              name: 'Evaluate now',
              exact: true
            })
            .count(),
          0
        )
        await page.screenshot({ path: `/tmp/observed-${resource}-deleted-mobile.png` })
        await actions().click()
        await page
          .getByRole('menuitem', {
            name: 'Delete permanently',
            exact: true
          })
          .click()
        const dialog = page.getByRole('dialog')
        await dialog
          .getByText(
            'This permanently removes the item and its saved configuration. This action cannot be undone.',
            { exact: true }
          )
          .waitFor()
        await dialog
          .getByRole('button', {
            name: 'Delete permanently',
            exact: true
          })
          .click()
        await page.getByText('No deleted items', { exact: true }).waitFor()
        assert.ok(calls.includes('deleted'))
        assert.deepEqual(errors, [])
      } finally {
        await browser.close()
      }
    }
  )
}
