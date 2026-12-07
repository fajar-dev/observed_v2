import { fulfillApi } from './support/api-fixture.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { chromium } from 'playwright-core'
import { baseUrl, launchOptions } from './environment.mjs'
import { state } from './fixtures.mjs'

test(
  'dashboard and panel snapshots download frozen PNG/SVG with no editing controls or live queries',
  { timeout: 120000 },
  async () => {
    const browser = await chromium.launch(launchOptions)
    const directory = mkdtempSync(join(tmpdir(), 'observed-snapshot-test-'))

    try {
      const context = await browser.newContext({
        viewport: {
          width: 1440,
          height: 1000
        },
        acceptDownloads: true
      })
      const user = {
        id: randomUUID(),
        name: 'Snapshot reader',
        email: 'snapshot@example.test',
        role: 'viewer',
        enabled: true
      }
      const dashboard = structuredClone(state.dashboard)
      dashboard.name = 'Monitoring snapshot'
      dashboard.panels = [
        {
          ...dashboard.panels[0],
          title: 'Current reading',
          type: 'stat',
          span: 6,
          height: 4,
          x: 0,
          y: 0,
          options: {
            ...dashboard.panels[0].options,
            decimals: 2,
            legend: false
          }
        },
        {
          ...dashboard.panels[0],
          id: randomUUID(),
          title: 'History',
          type: 'line',
          span: 6,
          height: 4,
          x: 6,
          y: 0
        },
        {
          ...dashboard.panels[0],
          id: randomUUID(),
          title: 'Readings table',
          type: 'table',
          span: 12,
          height: 4,
          x: 0,
          y: 4
        }
      ]
      dashboard.panels.push({
        ...dashboard.panels[0],
        id: randomUUID(),
        title: 'Reference image',
        type: 'image',
        span: 6,
        height: 3,
        x: 0,
        y: 8,
        options: {
          ...dashboard.panels[0].options,
          imageSource: baseUrl + '/snapshot-image.png',
          imageAlt: 'Reference image'
        }
      })
      let allowImageExport = true
      await context.route('**/snapshot-image.png', route =>
        fulfillApi(route, {
          status: !allowImageExport && route.request().resourceType() === 'fetch' ? 503 : 200,
          contentType: 'image/svg+xml',
          body: '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="40"><rect width="80" height="40" fill="#356f9f"/></svg>'
        })
      )
      let queries = 0
      await context.route('**/api/**', (route) => {
        const path = new URL(route.request().url()).pathname
          .replace('/api/', '')
          .replace(/^(data-sources|dashboard-folders)\/options$/, '$1')
        const empty = {
          items: [],
          events: [],
          cursor: '0'
        }

        if (path === 'notifications/stream') {
          return fulfillApi(route, {
            contentType: 'text/event-stream',
            body: 'event: notifications\ndata: ' + JSON.stringify(empty) + '\n\n'
          })
        }

        if (path === 'queries') {
          queries++

          return fulfillApi(route, {
            json: {
              columns: ['_time', 'value'],
              rows: [
                {
                  _time: new Date(Date.now() - 60000).toISOString(),
                  value: 36.5
                },
                {
                  _time: new Date().toISOString(),
                  value: 42.125
                }
              ],
              duration: 2,
              truncated: false
            }
          })
        }

        const records = {
          'auth/time-zone': { timeZone: 'UTC' },
          'auth/session': {
            user,
            canRefresh: false
          },
          'auth/config': {
            setupRequired: false,
            providers: []
          },
          'data-sources': [state.source],
          'dashboards': [dashboard],
          ['dashboards/' + dashboard.id]: dashboard,
          'variables/resolve': {
            variables: [],
            values: {},
            selections: {},
            errors: {}
          },
          'notifications': empty
        }

        return fulfillApi(route, { json: records[path] ?? [] })
      })
      const page = await context.newPage()
      const errors = []
      page.on('pageerror', error => errors.push(error.message))
      await page.goto(baseUrl + '/dashboards/' + dashboard.id)
      const panel = page.locator('[data-panel-snapshot]').first()
      await panel.getByText('42.13', { exact: true }).waitFor()
      await page.waitForFunction(
        () => document.querySelectorAll('[data-snapshot-loading="true"]').length === 0
      )
      const queryCount = queries

      async function openSaveAs(scope) {
        if (scope === 'panel') {
          await panel.hover()
          await panel
            .getByRole('button', {
              name: 'Panel actions',
              exact: true
            })
            .click()
        } else {
          await page
            .getByRole('button', {
              name: 'Dashboard actions',
              exact: true
            })
            .click()
        }

        await page
          .getByRole('menuitem', {
            name: 'Save as',
            exact: true
          })
          .hover()
      }

      async function save(scope, format) {
        await openSaveAs(scope)
        const pending = page.waitForEvent('download')
        await page
          .getByRole('menuitem', {
            name: format.toUpperCase(),
            exact: true
          })
          .click()
        const download = await pending
        assert.equal(await download.failure(), null)
        assert.ok(download.suggestedFilename().endsWith('.' + format))
        const path = join(directory, scope + '.' + format)
        await download.saveAs(path)

        return {
          path,
          content: readFileSync(path)
        }
      }

      const svg = await save('panel', 'svg')
      const xml = svg.content.toString()
      assert.ok(xml.includes('<svg') && xml.includes('foreignObject'))
      assert.ok(xml.includes('42.13') && xml.includes('Current reading'))
      assert.ok(!xml.includes('aria-label="Panel actions"'))
      assert.ok(!/<script[\s>]/i.test(xml))
      const png = await save('panel', 'png')
      assert.deepEqual([...png.content.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10])
      assert.ok(png.content.readUInt32BE(16) >= 400)
      assert.ok(png.content.readUInt32BE(20) >= 200)
      const full = await save('dashboard', 'svg')
      const fullXml = full.content.toString()

      for (const title of [
        'Monitoring snapshot',
        'Current reading',
        'History',
        'Readings table',
        '42.13'
      ]) {
        assert.ok(fullXml.includes(title), title)
      }

      assert.ok(!fullXml.includes('aria-label="Dashboard actions"'))
      assert.ok(
        fullXml.includes('data:image/svg+xml;base64,'),
        'Linked images are embedded in the snapshot'
      )
      const fullPng = await save('dashboard', 'png')
      allowImageExport = false
      await openSaveAs('dashboard')
      await page
        .getByRole('menuitem', {
          name: 'SVG',
          exact: true
        })
        .click()
      await page
        .locator('[data-slot="description"]')
        .filter({ hasText: 'An image could not be included.' })
        .waitFor()
      allowImageExport = true
      assert.equal(queries, queryCount, 'Snapshot export must not requery readings')

      // Render the downloaded SVG and PNG independently, with their own embedded assets.
      const preview = await context.newPage()

      for (const [format, file] of [
        ['svg', svg],
        ['png', png],
        ['dashboard-svg', full],
        ['dashboard-png', fullPng]
      ]) {
        const mime = format.endsWith('svg') ? 'image/svg+xml' : 'image/png'
        await preview.setContent(
          '<img style="max-width:100%;height:auto" alt="Snapshot" src="data:'
          + mime
          + ';base64,'
          + file.content.toString('base64')
          + '">'
        )
        await preview.getByAltText('Snapshot').evaluate(image => image.decode())
        assert.ok(
          await preview
            .getByAltText('Snapshot')
            .evaluate(image => image.naturalWidth > 0 && image.naturalHeight > 0)
        )
        await preview.screenshot({ path: '/tmp/observed-exported-panel-' + format + '.png' })
      }

      await preview.close()
      await page.setViewportSize({
        width: 390,
        height: 844
      })
      await page
        .getByRole('button', {
          name: 'Appearance',
          exact: true
        })
        .click()
      await page
        .getByRole('menuitemcheckbox', {
          name: 'Dark',
          exact: true
        })
        .click()
      await save('panel', 'png')
      await page.screenshot({ path: '/tmp/observed-snapshot-mobile-dark.png' })
      assert.deepEqual(errors, [])
      await context.close()
    } finally {
      await browser.close()
      rmSync(directory, {
        recursive: true,
        force: true
      })
    }
  }
)
