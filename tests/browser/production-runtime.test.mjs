import { fulfillApi } from './support/api-fixture.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { chromium } from 'playwright-core'
import { baseUrl, launchOptions } from './environment.mjs'
import { mockMapTiles } from './support/map-tiles.mjs'
import { state } from './fixtures.mjs'

for (const publicOrigin of [
  'http://observed-production.test',
  'https://observed-production.test'
]) {
  test('dashboard panel and row editing work at ' + publicOrigin, { timeout: 120000 }, async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      for (const width of [1440, 390]) {
        let saved = {
          ...structuredClone(state.dashboard),
          panels: [],
          sections: [],
          variables: [],
          refresh: 0
        }
        const writes = []
        const errors = []
        const confirmations = []
        const context = await browser.newContext({
          viewport: {
            width,
            height: 1000
          }
        })
        // Keep the browser's public origin while serving the actual build from the QA server.
        await context.route('**/*', async (route) => {
          const url = new URL(route.request().url())
          const response = await route.fetch({ url: baseUrl + url.pathname + url.search })
          await fulfillApi(route, { response })
        })
        await context.route('**/api/**', async (route) => {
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

          if (path === 'dashboards' && route.request().method() === 'POST') {
            saved = {
              ...saved,
              ...route.request().postDataJSON(),
              revision: 1
            }
            writes.push(structuredClone(saved))

            return fulfillApi(route, { json: saved })
          }

          if (path === 'dashboards/' + saved.id) {
            if (route.request().method() === 'PUT') {
              saved = {
                ...saved,
                ...route.request().postDataJSON(),
                revision: saved.revision + 1
              }
              writes.push(structuredClone(saved))
            }

            return fulfillApi(route, { json: saved })
          }

          const records = {
            'auth/session': {
              user: {
                id: randomUUID(),
                name: 'Analyst',
                email: 'production@example.test',
                role: 'admin',
                enabled: true
              },
              canRefresh: false
            },
            'data-sources': [state.source],
            'alert-hooks/options': [],
            'dashboards': [saved],
            'dashboard-folders': [],
            'alert-rules': [],
            'variables/resolve': {
              variables: [],
              values: {},
              selections: {},
              errors: {}
            },
            'queries': {
              columns: ['_time', '_value'],
              rows: [
                {
                  _time: new Date().toISOString(),
                  _value: 0.28
                }
              ],
              duration: 1,
              truncated: false
            },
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
        await mockMapTiles(context)
        const page = await context.newPage()
        page.on('pageerror', error => errors.push(error.message))
        page.on('console', (message) => {
          if (message.type() === 'error') {
            errors.push(message.text())
          }
        })
        page.on('dialog', (dialog) => {
          confirmations.push(dialog.message())
          void dialog.accept()
        })
        await page.goto(publicOrigin + '/dashboards/new')
        await page.waitForFunction(() => {
          const icon = document.querySelector('[aria-label="Notifications"] .iconify')

          return icon && getComputedStyle(icon).maskImage !== 'none'
        })
        assert.equal(await page.evaluate(() => isSecureContext), publicOrigin.startsWith('https:'))
        assert.equal(
          await page.evaluate(() => typeof crypto.randomUUID),
          publicOrigin.startsWith('https:') ? 'function' : 'undefined'
        )
        await page
          .getByRole('button', {
            name: 'Add to dashboard',
            exact: true
          })
          .click()
        await page
          .getByRole('menuitem', {
            name: 'Add row',
            exact: true
          })
          .click()
        const temporaryRow = page.getByRole('dialog', {
          name: 'Add row',
          exact: true
        })
        await temporaryRow
          .getByRole('textbox', {
            name: 'Row title',
            exact: false
          })
          .fill('Temporary group')
        await temporaryRow
          .getByRole('button', {
            name: 'Add row',
            exact: true
          })
          .click()
        await temporaryRow.waitFor({ state: 'hidden' })
        await page.getByText('Unsaved', { exact: true }).waitFor()
        await page
          .getByRole('button', {
            name: 'Discard changes',
            exact: true
          })
          .click()
        await page.waitForURL(publicOrigin + '/dashboards')
        assert.deepEqual(confirmations, ['Discard unsaved dashboard changes?'])
        confirmations.length = 0
        await page.goto(publicOrigin + '/dashboards/new')
        await page
          .getByRole('button', {
            name: 'Add to dashboard',
            exact: true
          })
          .click()
        await page
          .getByRole('menuitem', {
            name: 'Add panel',
            exact: true
          })
          .click()
        let editor = page.getByRole('dialog', {
          name: 'Add panel',
          exact: true
        })

        try {
          await editor.waitFor({ timeout: 5000 })
        } catch {
          assert.fail('Panel editor did not open: ' + JSON.stringify(errors))
        }

        if (width < 1024) {
          await editor
            .getByRole('tab', {
              name: 'Appearance',
              exact: true
            })
            .click()
        }

        await editor
          .getByRole('textbox', {
            name: 'Panel title',
            exact: true
          })
          .fill('Instance latency')

        if (width < 1024) {
          await editor
            .getByRole('tab', {
              name: 'Data & preview',
              exact: true
            })
            .click()
        }

        await editor
          .getByRole('tab', {
            name: 'Code',
            exact: true
          })
          .click()
        await editor
          .getByRole('textbox', {
            name: 'Query',
            exact: true
          })
          .fill('from(bucket: "service-metrics") |> range(start: -1h)')
        const queried = page.waitForResponse(
          response =>
            response.url().endsWith('/api/queries') && response.request().method() === 'POST'
        )
        await editor
          .getByRole('button', {
            name: 'Run queries',
            exact: true
          })
          .click()
        await queried
        await editor
          .getByRole('combobox', {
            name: 'Select visualization',
            exact: true
          })
          .click()
        await page
          .getByRole('option', {
            name: 'Sensor map',
            exact: true
          })
          .click()

        if (width < 1024) {
          await editor
            .getByRole('tab', {
              name: 'Appearance',
              exact: true
            })
            .click()
        }

        await editor
          .getByRole('button', {
            name: 'Add sensor marker',
            exact: true
          })
          .click()
        await editor
          .getByRole('button', {
            name: '_value',
            exact: true
          })
          .waitFor()
        await editor
          .getByRole('combobox', {
            name: 'Select visualization',
            exact: true
          })
          .click()
        await page
          .getByRole('option', {
            name: 'Time series',
            exact: true
          })
          .click()
        await editor
          .getByRole('button', {
            name: 'Apply panel',
            exact: true
          })
          .click()
        await editor.waitFor({ state: 'hidden' })
        await page
          .getByRole('button', {
            name: 'Panel actions',
            exact: true
          })
          .click()
        await page
          .getByRole('menuitem', {
            name: 'Duplicate',
            exact: true
          })
          .click()
        await page
          .getByRole('button', {
            name: 'Add to dashboard',
            exact: true
          })
          .click()
        await page
          .getByRole('menuitem', {
            name: 'Add row',
            exact: true
          })
          .click()
        const row = page.getByRole('dialog', {
          name: 'Add row',
          exact: true
        })
        await row
          .getByRole('textbox', {
            name: 'Row title',
            exact: false
          })
          .fill('Service metrics')
        await row
          .getByRole('button', {
            name: 'Add row',
            exact: true
          })
          .click()
        await row.waitFor({ state: 'hidden' })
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
        await page.waitForURL(publicOrigin + '/dashboards/' + saved.id)
        assert.equal(writes.length, 1)
        assert.equal(saved.panels.length, 2)
        assert.equal(saved.sections.length, 1)
        const ids = [...saved.panels, ...saved.sections].map(item => item.id)
        assert.equal(new Set(ids).size, ids.length)
        assert.ok(
          ids.every(id =>
            /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(id)
          )
        )
        await page.reload()
        await page.locator('[data-dashboard-snapshot][data-snapshot-loading="false"]').waitFor()
        await page
          .getByRole('button', {
            name: 'Edit dashboard',
            exact: true
          })
          .waitFor()
        await page.getByText('Instance latency', { exact: true }).first().waitFor()
        const panelCard = page.locator('.panel-surface').first()
        const menuButton = panelCard.getByRole('button', {
          name: 'Panel actions',
          exact: true
        })
        await page.mouse.move(0, 0)
        assert.equal(await menuButton.evaluate(element => getComputedStyle(element).opacity), '0')
        await panelCard.hover()
        assert.equal(await menuButton.evaluate(element => getComputedStyle(element).opacity), '1')
        const cardBounds = await panelCard.boundingBox()
        const menuBounds = await menuButton.boundingBox()
        assert.ok(cardBounds.x + cardBounds.width - menuBounds.x - menuBounds.width <= 8)
        assert.ok(menuBounds.y - cardBounds.y <= 8)
        await page
          .getByRole('button', {
            name: 'Edit dashboard',
            exact: true
          })
          .click()
        await page
          .getByRole('button', {
            name: 'Panel actions',
            exact: true
          })
          .first()
          .click()
        await page
          .getByRole('menuitem', {
            name: 'Edit',
            exact: true
          })
          .click()
        editor = page.getByRole('dialog', {
          name: 'Edit panel',
          exact: true
        })
        await editor.waitFor()
        await editor
          .getByRole('button', {
            name: 'Discard',
            exact: true
          })
          .click()
        await editor.waitFor({ state: 'hidden' })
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
        await page
          .getByRole('button', {
            name: 'Panel actions',
            exact: true
          })
          .first()
          .click()

        for (const label of ['Duplicate', 'Move to row', 'Remove']) {
          assert.equal(
            await page
              .getByRole('menuitem', {
                name: label,
                exact: true
              })
              .count(),
            0
          )
        }

        await page.keyboard.press('Escape')
        await page
          .getByRole('button', {
            name: 'Edit dashboard',
            exact: true
          })
          .click()
        await page
          .getByRole('button', {
            name: 'Panel actions',
            exact: true
          })
          .first()
          .click()

        for (const label of ['Duplicate', 'Move to row', 'Remove']) {
          await page
            .getByRole('menuitem', {
              name: label,
              exact: true
            })
            .waitFor()
        }

        await page
          .getByRole('menuitem', {
            name: 'Remove',
            exact: true
          })
          .click()
        const removal = page.getByRole('dialog', { name: /^Remove .+\?$/ })
        await removal.waitFor()
        await removal
          .getByRole('button', {
            name: 'Cancel',
            exact: true
          })
          .click()
        await removal.waitFor({ state: 'hidden' })
        assert.equal(await page.locator('[data-panel-id]').count(), 2)
        await page
          .getByRole('button', {
            name: 'Save dashboard',
            exact: true
          })
          .waitFor()
        await page
          .getByRole('button', {
            name: 'Panel actions',
            exact: true
          })
          .first()
          .click()
        await page
          .getByRole('menuitem', {
            name: 'Remove',
            exact: true
          })
          .click()
        await removal
          .getByRole('button', {
            name: 'Remove',
            exact: true
          })
          .click()
        await removal.waitFor({ state: 'hidden' })
        await page.waitForFunction(() => document.querySelectorAll('[data-panel-id]').length === 1)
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
        assert.equal(saved.panels.length, 1)
        await page.reload()
        await page.locator('[data-dashboard-snapshot][data-snapshot-loading="false"]').waitFor()
        await page
          .getByRole('button', {
            name: 'Edit dashboard',
            exact: true
          })
          .waitFor()
        assert.equal(await page.locator('[data-panel-id]').count(), 1)
        assert.deepEqual(errors, [])
        assert.deepEqual(
          confirmations,
          [],
          'Saving a dashboard must not prompt about unsaved changes'
        )
        await page.screenshot({
          path:
            '/tmp/observed-production-'
            + (publicOrigin.startsWith('https:') ? 'https' : 'http')
            + '-'
            + width
            + '.png',
          fullPage: true
        })
        await context.close()
      }
    } finally {
      await browser.close()
    }
  })
}
