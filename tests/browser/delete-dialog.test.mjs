import { fulfillApi } from './support/api-fixture.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { chromium } from 'playwright-core'
import { baseUrl, launchOptions } from './environment.mjs'
import { state } from './fixtures.mjs'

test(
  'all resource delete dialogs share a distinct compact confirmation layout',
  { timeout: 90000 },
  async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      const context = await browser.newContext({
        viewport: {
          width: 1440,
          height: 1000
        }
      })
      const dashboard = {
        ...state.dashboard,
        name: 'Production API — queue depth and latency monitoring dashboard'
      }
      const admin = {
        id: randomUUID(),
        name: 'Administrator',
        email: 'admin@example.test',
        role: 'admin',
        enabled: true
      }
      const user = {
        id: randomUUID(),
        name: 'Service analyst',
        email: 'analyst@example.test',
        role: 'editor',
        enabled: true
      }
      await context.route('**/api/**', (route) => {
        const path = new URL(route.request().url()).pathname
          .replace('/api/', '')
          .replace(/^(data-sources|dashboard-folders)\/options$/, '$1')

        if (path === 'auth/time-zone') {
          return fulfillApi(route, { json: { timeZone: 'UTC' } })
        }

        if (path === 'notifications/stream') {
          return fulfillApi(route, {
            contentType: 'text/event-stream',
            body: 'event: notifications\ndata: {"items":[],"events":[],"cursor":"0"}\n\n'
          })
        }

        const records = {
          'auth/session': {
            user: admin,
            canRefresh: false
          },
          'data-sources': [state.source],
          'alert-hooks/options': [state.first],
          'dashboards': [dashboard],
          'dashboard-folders': [],
          'alert-rules': [state.alert],
          'users': [admin, user],
          'notifications': {
            items: [],
            events: [],
            cursor: '0'
          }
        }

        return fulfillApi(route, {
          json: records[path === 'alert-hooks' ? 'alert-hooks/options' : path] ?? []
        })
      })
      const page = await context.newPage()
      const errors = []
      page.on('pageerror', error => errors.push(error.message))

      for (const [path, menu, label, resource] of [
        ['/dashboards', 'Dashboard actions', dashboard.name, 'dashboard'],
        ['/alerts', 'Alert actions', state.alert.name, 'alert rule'],
        ['/configuration', 'Data source actions', state.source.name, 'data source'],
        [
          '/configuration?section=alert-hooks',
          'Alert hook actions',
          state.first.name,
          'Alert Hook'
        ],
        ['/users', 'User actions', user.name, 'user']
      ]) {
        await page.goto(baseUrl + path)
        const action =
          path === '/users'
            ? page.getByRole('row').filter({ hasText: user.email }).getByRole('button', {
                name: menu,
                exact: true
              })
            : page
                .getByRole('button', {
                  name: menu,
                  exact: true
                })
                .first()
        await action.click()
        await page
          .getByRole('menuitem', {
            name: 'Remove',
            exact: true
          })
          .click()
        const dialog = page.getByRole('dialog', {
          name: 'Remove ' + label + '?',
          exact: true
        })
        await dialog.waitFor()
        await dialog
          .getByRole('heading', {
            name: 'Remove ' + resource + '?',
            exact: true
          })
          .waitFor()
        await dialog.getByText(label, { exact: true }).waitFor()
        assert.equal(await dialog.locator('input,textarea,select').count(), 0)

        for (const width of [1440, 390, 320]) {
          await page.setViewportSize({
            width,
            height: 1000
          })
          await dialog.evaluate(async (element) => {
            await new Promise(resolve => requestAnimationFrame(resolve))
            await Promise.all(
              element.getAnimations().map(animation => animation.finished.catch(() => undefined))
            )
          })
          const bounds = await dialog.boundingBox()
          assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width + 1)
          assert.ok(bounds.width <= 354, 'Delete confirmation should stay compact')
          assert.ok(
            await dialog.evaluate(element => element.scrollWidth <= element.clientWidth + 1)
          )
          const cancel = await dialog
            .getByRole('button', {
              name: 'Cancel',
              exact: true
            })
            .boundingBox()
          const confirm = await dialog
            .getByRole('button', {
              name: 'Remove',
              exact: true
            })
            .boundingBox()
          assert.equal(cancel.height, confirm.height)
          assert.ok(cancel.x < confirm.x)
          assert.ok(bounds.height < 240)
          const nameFits = await dialog
            .getByText(label, { exact: true })
            .evaluate(
              element =>
                element.clientHeight <= parseFloat(getComputedStyle(element).lineHeight) * 2 + 1
            )
          assert.equal(nameFits, true, 'Resource names should occupy at most two lines')
          assert.equal(await dialog.locator('input,textarea,select').count(), 0)

          if (path === '/dashboards') {
            await page.screenshot({
              path: '/tmp/observed-delete-confirmation-' + width + '.png',
              fullPage: true
            })
          }
        }

        await dialog
          .getByRole('button', {
            name: 'Cancel',
            exact: true
          })
          .click()
        await dialog.waitFor({ state: 'hidden' })
        await page.setViewportSize({
          width: 1440,
          height: 1000
        })
      }

      assert.deepEqual(errors, [])
    } finally {
      await browser.close()
    }
  }
)
