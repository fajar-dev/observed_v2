import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { chromium } from 'playwright-core'
import { state } from './fixtures.mjs'
import { baseUrl, launchOptions } from './environment.mjs'

const database = process.env.PROGRESSIVE_TEST_DATABASE_URL
const enabled = !!database && new URL(database).pathname.endsWith('_test')

test(
  'live progressive charts precede completion, busy refresh does not cancel, and inspector/zoom reuse exact stored rows',
  {
    skip: !enabled,
    timeout: 90000
  },
  async () => {
    let upstreamCalls = 0
    let completed = false
    let aborted = false
    let cookies = ''
    let source
    let dashboard
    let browser
    const query =
      'from(bucket: "sensor") |> range(start: v.timeRangeStart, stop: v.timeRangeStop) |> aggregateWindow(every: 500ms, fn: mean, createEmpty: false)'
    const count = 6000
    const start = Date.now() - 30 * 86400000
    const csv = (from, to) =>
      Array.from({ length: to - from }, (_, n) => {
        const i = from + n

        return `,,0,${new Date(start + (i * 30 * 86400000) / count).toISOString()},${i},SG-1\n`
      }).join('')
    const upstream = createServer((req, res) => {
      let body = ''
      req.on('data', chunk => (body += chunk))
      req.on('end', () => {
        upstreamCalls++
        completed = false
        assert.ok(JSON.parse(body).query.endsWith(query))
        res.writeHead(200, { 'content-type': 'text/csv' })
        res.write(
          '#datatype,string,long,dateTime:RFC3339,double,string\n,result,table,_time,_value,channel\n'
          + csv(0, 2048)
        )
        const timer = setTimeout(() => {
          completed = true
          res.end(csv(2048, count))
        }, 6500)
        res.on('close', () => {
          clearTimeout(timer)

          if (!completed) {
            aborted = true
          }
        })
      })
    })
    await new Promise(resolve => upstream.listen(0, '127.0.0.1', resolve))

    async function api(path, body, method) {
      const response = await fetch(baseUrl + '/api/' + path, {
        method: method ?? (body ? 'POST' : 'GET'),
        headers: {
          'Cookie': cookies,
          'content-type': 'application/json'
        },
        ...(body ? { body: JSON.stringify(body) } : {})
      })

      if (response.headers.getSetCookie().length) {
        cookies = response.headers
          .getSetCookie()
          .map(value => value.split(';')[0])
          .join('; ')
      }

      assert.equal(response.ok, true, await (response.ok ? Promise.resolve('') : response.text()))

      const text = await response.text()

      return text ? JSON.parse(text).data : undefined
    }

    try {
      const config = await api('auth/config')
      await api('auth/' + (config.setupRequired ? 'setup' : 'sign-in'), {
        name: 'Progressive QA',
        email: 'progressive@example.test',
        password: 'Isolated-progress-password-123!'
      })
      source = await api('data-sources', {
        name: 'Progressive synthetic source',
        url: `http://127.0.0.1:${upstream.address().port}`,
        queryLanguage: 'flux',
        organization: 'qa',
        database: 'sensor'
      })
      dashboard = await api('dashboards', {
        ...state.dashboard,
        name: 'Progressive QA',
        id: undefined,
        folder: '',
        range: '30d',
        refresh: 5,
        panels: [
          {
            ...state.dashboard.panels[0],
            dataSourceId: source.id,
            query,
            title: 'Synthetic exact sensor'
          }
        ]
      })
      browser = await chromium.launch(launchOptions)
      const context = await browser.newContext({
        viewport: {
          width: 1440,
          height: 1100
        }
      })
      await context.addCookies(
        cookies.split('; ').map((value) => {
          const split = value.indexOf('=')

          return {
            name: value.slice(0, split),
            value: value.slice(split + 1),
            url: baseUrl
          }
        })
      )
      const page = await context.newPage()
      const errors = []
      const resultRequests = []
      page.on('pageerror', error => errors.push(error.message))
      page.on('console', (message) => {
        if (['error', 'warning'].includes(message.type())) {
          errors.push(message.text())
        }
      })
      page.on('request', (req) => {
        if (req.url().includes('/api/queries/results/')) {
          resultRequests.push(req.url())
        }
      })
      await page.goto(baseUrl + '/dashboards/' + dashboard.id)
      await page.locator('.chart-plot canvas').waitFor()
      await page.getByText('Receiving data… results are not complete yet.').waitFor()
      assert.equal(completed, false, 'First chart must appear before the upstream result ends')
      assert.equal(resultRequests.length, 0, 'Inspector must not fetch data during chart loading')
      await page.getByText('Receiving data… results are not complete yet.').waitFor({
        state: 'hidden',
        timeout: 20000
      })
      assert.equal(upstreamCalls, 1, 'The five-second auto-refresh must skip a busy panel')
      assert.equal(aborted, false)
      await page
        .getByRole('combobox', {
          name: 'Auto refresh',
          exact: true
        })
        .click()
      await page
        .getByRole('option', {
          name: 'Off',
          exact: true
        })
        .click()
      await page.locator('.panel-menu').first().click()
      await page
        .getByRole('menuitem', {
          name: 'Query inspector',
          exact: true
        })
        .click()
      const inspector = page.getByRole('dialog', {
        name: 'Query inspector',
        exact: true
      })
      assert.equal(resultRequests.length, 0, 'Stats must not fetch original rows')
      await inspector.getByText('6,000', { exact: true }).waitFor()
      await inspector
        .getByRole('tab', {
          name: 'Data',
          exact: true
        })
        .click()
      await inspector.getByRole('table').waitFor()
      assert.equal(resultRequests.length, 1)
      await inspector
        .getByRole('button', {
          name: 'Last page',
          exact: true
        })
        .click()
      await inspector.getByText('5999', { exact: true }).waitFor()
      await inspector
        .getByRole('tab', {
          name: 'JSON',
          exact: true
        })
        .click()
      await inspector.locator('pre').waitFor()
      assert.match(await inspector.locator('pre').innerText(), /pagination/)
      assert.equal(upstreamCalls, 1, 'Inspecting data and JSON must never rerun InfluxDB')
      await page.keyboard.press('Escape')
      await inspector.waitFor({ state: 'hidden' })
      const plot = page.locator('.chart-plot')
      const bounds = await plot.boundingBox()
      await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2)
      await page.keyboard.down('Shift')
      await page.mouse.wheel(0, -200)
      await page.keyboard.up('Shift')
      await page
        .getByRole('button', {
          name: 'Reset zoom',
          exact: true
        })
        .waitFor()
      assert.equal(upstreamCalls, 1)
      await page.screenshot({ path: '/tmp/observed-progressive-result.png' })
      assert.deepEqual(errors, [])
    } catch (error) {
      console.error(error)

      throw error
    } finally {
      await browser?.close()

      if (dashboard) {
        await api('dashboards/' + dashboard.id, undefined, 'DELETE')
      }

      if (source) {
        await api('data-sources/' + source.id, undefined, 'DELETE')
      }

      upstream.closeAllConnections()
      await new Promise(resolve => upstream.close(resolve))
    }
  }
)
