import { fulfillApi } from './support/api-fixture.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { baseUrl, launchOptions } from './environment.mjs'
import { state } from './fixtures.mjs'

test(
  'import errors identify variables and panels, mapping edits invalidate diagnostics, and corrected drafts save',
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
      const definition = {
        ...structuredClone(state.dashboard),
        panels: [
          {
            ...structuredClone(state.dashboard.panels[0]),
            dataSourceVariable: 'source'
          }
        ],
        variables: [
          {
            name: 'source',
            type: 'datasource',
            label: 'Source',
            values: [state.source.id],
            current: state.source.id
          },
          {
            name: 'Bucket',
            type: 'query',
            label: '',
            values: ['metrics'],
            current: 'metrics',
            query: 'choices',
            dataSourceId: state.source.id,
            dataSourceVariable: 'source'
          }
        ]
      }
      let phase = 'variable-error'
      let writes = 0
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

        if (path === 'dashboard-imports/preview') {
          return fulfillApi(route, {
            json: {
              dashboard: definition,
              warnings: []
            }
          })
        }

        if (path === 'dashboard-imports/check') {
          const dashboard = route.request().postDataJSON()

          return fulfillApi(route, {
            json: {
              variables: {
                variables: dashboard.variables,
                values: {
                  source: state.source.id,
                  Bucket: 'metrics'
                },
                selections: {},
                errors: phase === 'variable-error' ? { Bucket: 'No choices were returned.' } : {}
              },
              panels: dashboard.panels.map(panel => ({
                id: panel.id,
                title: panel.title,
                rows: 1,
                status: phase === 'panel-error' ? 'error' : 'ready',
                message: phase === 'panel-error' ? 'Query timed out.' : undefined
              }))
            }
          })
        }

        if (path === 'dashboards' && route.request().method() === 'POST') {
          writes++

          return fulfillApi(route, {
            json: {
              ...route.request().postDataJSON(),
              id: definition.id
            }
          })
        }

        const records = {
          'auth/session': {
            user: {
              id: state.source.id,
              name: 'Analyst',
              email: 'import@example.test',
              role: 'admin',
              enabled: true
            },
            canRefresh: false
          },
          'data-sources': [state.source],
          'dashboards': [],
          'dashboard-folders': [],
          ['dashboards/' + definition.id]: definition,
          'variables/resolve': {
            variables: definition.variables,
            values: {},
            selections: {},
            errors: {}
          },
          'queries': {
            columns: [],
            rows: [],
            duration: 0,
            truncated: false
          },
          'notifications': {
            items: [],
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
      await page.goto(baseUrl + '/dashboards')
      await page
        .getByRole('button', {
          name: 'New dashboard',
          exact: true
        })
        .click()
      await page
        .getByRole('menuitem', {
          name: 'Import JSON',
          exact: true
        })
        .click()
      const dialog = page.getByRole('dialog', {
        name: 'Import dashboard',
        exact: true
      })
      await dialog.locator('input[type="file"]').setInputFiles({
        name: 'too-large.json',
        mimeType: 'application/json',
        buffer: Buffer.alloc(2 * 1024 * 1024 + 1)
      })
      await page
        .getByText('Select a dashboard JSON file smaller than 2 MB.', { exact: true })
        .waitFor()
      await dialog.locator('input[type="file"]').setInputFiles({
        name: 'structure.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(definition))
      })
      await dialog.getByText('structure.json', { exact: true }).waitFor()
      await dialog
        .getByRole('tab', {
          name: 'Paste',
          exact: true
        })
        .click()
      assert.ok(
        (
          await dialog
            .getByRole('textbox', {
              name: 'Dashboard JSON',
              exact: true
            })
            .innerText()
        ).includes(definition.name)
      )
      await dialog
        .getByRole('tab', {
          name: 'Upload',
          exact: true
        })
        .click()
      await dialog.getByText('structure.json', { exact: true }).waitFor()
      await dialog
        .getByRole('tab', {
          name: 'Paste',
          exact: true
        })
        .click()
      await dialog
        .getByRole('textbox', {
          name: 'Dashboard JSON',
          exact: true
        })
        .fill('invalid JSON')
      await dialog
        .getByRole('button', {
          name: 'Preview import',
          exact: true
        })
        .click()
      await page
        .getByText(
          'The dashboard JSON is invalid. Check its commas, brackets, and quoted strings, then try again.',
          { exact: true }
        )
        .waitFor()
      await dialog
        .getByRole('textbox', {
          name: 'Dashboard JSON',
          exact: true
        })
        .fill(JSON.stringify(definition))
      await dialog
        .getByRole('button', {
          name: 'Preview import',
          exact: true
        })
        .click()
      await dialog
        .getByRole('combobox', {
          name: 'Source for variable Bucket',
          exact: true
        })
        .waitFor()

      for (const width of [1440, 390]) {
        await page.setViewportSize({
          width,
          height: 1000
        })
        assert.equal(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          true
        )
        await page.screenshot({
          path: `/tmp/observed-import-mapping-${width}.png`,
          fullPage: true
        })
      }

      await dialog
        .getByRole('button', {
          name: 'Test dashboard queries',
          exact: true
        })
        .click()
      await dialog
        .getByText('Variable "Bucket": No choices were returned.', { exact: true })
        .waitFor()
      await dialog
        .getByRole('textbox', {
          name: 'Query for variable Bucket',
          exact: true
        })
        .fill('corrected choices')
      assert.equal(
        await dialog
          .getByText('Variable "Bucket": No choices were returned.', { exact: true })
          .count(),
        0
      )
      phase = 'panel-error'
      await dialog
        .getByRole('button', {
          name: 'Import dashboard',
          exact: true
        })
        .click()
      await page.getByText('Panel "CPU": Query timed out.', { exact: true }).waitFor()
      assert.equal(writes, 0)
      phase = 'ready'
      await dialog
        .getByRole('button', {
          name: 'Import dashboard',
          exact: true
        })
        .click()
      await dialog.waitFor({ state: 'hidden' })
      assert.equal(writes, 1)
      assert.deepEqual(errors, [])
    } finally {
      await browser.close()
    }
  }
)
