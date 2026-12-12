import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import protobuf from 'protobufjs'
import { chromium } from 'playwright-core'
import { state } from './fixtures.mjs'
import { baseUrl, launchOptions } from './environment.mjs'

const database = process.env.PROGRESSIVE_TEST_DATABASE_URL
const enabled = !!database && new URL(database).pathname.endsWith('_test')

test(
  'live rolling refresh narrows source reads, retains the canvas and zoom, and manual refresh reloads the full window',
  {
    skip: !enabled,
    timeout: 90000
  },
  async () => {
    const bounds = []
    const requests = []
    const snapshots = []
    let comparisonWindow
    const root = await protobuf.load(
      new URL('../../shared/transport/query-stream.proto', import.meta.url).pathname
    )
    const Frame = root.lookupType('observed.query.v1.Frame')
    let cookies = ''
    let source
    let dashboard
    let browser
    const query =
      'from(bucket: "sensor") |> range(start: v.timeRangeStart, stop: v.timeRangeStop) |> aggregateWindow(every: 500ms, fn: mean, createEmpty: false)'
    const upstream = createServer((req, res) => {
      let body = ''
      req.on('data', chunk => (body += chunk))
      req.on('end', () => {
        const statement = JSON.parse(body).query
        assert.ok(statement.endsWith(query), 'The authored query must remain unchanged')
        const from = Date.parse(/timeRangeStart: time\(v: "([^"]+)"/.exec(statement)[1])
        const to = Date.parse(/timeRangeStop: time\(v: "([^"]+)"/.exec(statement)[1])
        bounds.push({
          from,
          to
        })
        let csv =
          '#datatype,string,long,dateTime:RFC3339,double,string\n,result,table,_time,_value,channel\n'

        for (let at = Math.floor(from / 500) * 500; at < to; at += 500) {
          const stop = Math.min(to, at + 500)
          csv += `,,0,${new Date(stop).toISOString()},${Math.sin((at / 500) * 0.31) * 5 + (Math.round(at / 500) % 79 === 0 ? 20 : 0)},SG-1\n`
        }

        res.writeHead(200, { 'content-type': 'text/csv' })

        if (to - from < 60000) {
          setTimeout(() => res.end(csv), 400)
        } else {
          res.end(csv)
        }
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
        range: '5m',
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
      await page.route('**/api/queries', (route) => {
        const input = route.request().postDataJSON()

        return comparisonWindow && !input.previousResultId
          ? route.continue({
              postData: JSON.stringify({
                ...input,
                ...comparisonWindow
              })
            })
          : route.continue()
      })
      const resultRequests = []
      page.on('pageerror', error => errors.push(error.message))
      page.on('console', (message) => {
        if (['error', 'warning'].includes(message.type())) {
          errors.push(message.text())
        }
      })
      page.on('request', (req) => {
        if (req.url().endsWith('/api/queries')) {
          requests.push(req.postDataJSON())
        }

        if (req.url().includes('/api/queries/results/')) {
          resultRequests.push(req.url())
        }
      })
      page.on('response', async (response) => {
        if (!response.url().endsWith('/api/queries') || !response.ok()) {
          return
        }

        try {
          const reader = protobuf.Reader.create(await response.body())

          while (reader.pos < reader.len) {
            const frame = Frame.decodeDelimited(reader)

            if (frame.complete && frame.overviewJson) {
              const drawing = frame.rows
                .map(row =>
                  row.cells.map(cell =>
                    Object.hasOwn(cell, 'number')
                      ? cell.number
                      : Object.hasOwn(cell, 'stringIndex')
                        ? frame.dictionary[cell.stringIndex]
                        : null
                  )
                )
                .map(cells => JSON.stringify(cells))
                .sort()
              snapshots.push({
                ...JSON.parse(frame.overviewJson),
                drawing,
                from: frame.from,
                to: frame.to
              })
            }
          }
        } catch (error) {
          errors.push(error.message)
        }
      })
      await page.goto(baseUrl + '/dashboards/' + dashboard.id)
      const plot = page.locator('.chart-plot')
      await plot.locator('canvas').waitFor()
      await page.waitForFunction(() => !document.querySelector('[data-snapshot-loading="true"]'))
      const canvas = await plot.locator('canvas').elementHandle()

      while (snapshots.length < 1) {
        await new Promise(resolve => setTimeout(resolve, 50))
      }

      assert.equal(bounds[0].to - bounds[0].from, 300000)
      const box = await plot.boundingBox()
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
      await page.keyboard.down('Shift')
      await page.mouse.wheel(0, -200)
      await page.keyboard.up('Shift')
      await page
        .getByRole('button', {
          name: 'Reset zoom',
          exact: true
        })
        .waitFor()
      const refresh = page.waitForRequest(
        req => req.url().endsWith('/api/queries') && !!req.postDataJSON().previousResultId
      )
      await refresh
      await page.waitForFunction(() => !!document.querySelector('[data-snapshot-loading="true"]'))
      assert.equal(await page.getByText('Receiving data… results are not complete yet.').count(), 0)
      assert.equal(await canvas.evaluate(element => element.isConnected), true)

      while (snapshots.length < 2) {
        await new Promise(resolve => setTimeout(resolve, 50))
      }

      await page.waitForFunction(() => !document.querySelector('[data-snapshot-loading="true"]'))
      assert.equal(await canvas.evaluate(element => element.isConnected), true)
      await page
        .getByRole('button', {
          name: 'Reset zoom',
          exact: true
        })
        .waitFor()
      assert.equal(snapshots[1].rolling.mode, 'incremental')
      assert.notEqual(snapshots[1].snapshotId, snapshots[0].snapshotId)
      assert.equal(requests[1].previousResultId, snapshots[0].snapshotId)
      assert.ok(bounds.slice(1).every(value => value.to - value.from < 60000))

      while (resultRequests.length < 2) {
        await new Promise(resolve => setTimeout(resolve, 50))
      }

      assert.equal(
        resultRequests.length,
        2,
        'Active zoom reads the newly completed snapshot without requerying InfluxDB'
      )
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
      comparisonWindow = {
        from: snapshots[1].from,
        to: snapshots[1].to
      }
      const manual = page.waitForRequest(req => req.url().endsWith('/api/queries'))
      await page
        .getByRole('button', {
          name: 'Refresh panels',
          exact: true
        })
        .click()
      assert.equal((await manual).postDataJSON().previousResultId, undefined)

      while (snapshots.length < 3) {
        await new Promise(resolve => setTimeout(resolve, 50))
      }

      assert.equal(snapshots.at(-1).rolling.mode, 'full')
      assert.deepEqual(
        snapshots.at(-1).drawing,
        snapshots[1].drawing,
        'Manual and rolling refresh must draw the same samples for the same exact time window'
      )
      await page
        .getByRole('button', {
          name: 'Reset zoom',
          exact: true
        })
        .waitFor()
      assert.equal(bounds.at(-1).to - bounds.at(-1).from, 300000)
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
