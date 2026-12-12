import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import pg from 'pg'
import { chromium } from 'playwright-core'
import { baseUrl, launchOptions } from './environment.mjs'

const connection = process.env.COLLECTION_TEST_DATABASE_URL

test(
  'live collection API and UI search beyond page one without downloading dashboard definitions',
  { skip: !connection },
  async () => {
    assert.ok(
      new URL(connection).pathname.endsWith('_test'),
      'Use an isolated database ending in _test'
    )
    const browser = await chromium.launch(launchOptions)
    const context = await browser.newContext({
      viewport: {
        width: 1440,
        height: 1000
      }
    })
    const pool = new pg.Pool({ connectionString: connection })
    const ids = []

    try {
      assert.equal(
        (
          await context.request.get(baseUrl + '/api/_nuxt_icon/lucide.json?icons=activity')
        ).status(),
        200
      )
      assert.equal((await context.request.get(baseUrl + '/api/dashboards')).status(), 401)
      const configuration = (await (await context.request.get(baseUrl + '/api/auth/config')).json())
        .data
      const signIn = await context.request.post(
        baseUrl + '/api/auth/' + (configuration.setupRequired ? 'setup' : 'sign-in'),
        {
          data: {
            name: 'Catalog QA',
            email: 'catalog@example.test',
            password: 'Isolated-catalog-password-123!'
          }
        }
      )
      assert.equal(signIn.status(), 200)

      for (let index = 0; index < 57; index++) {
        const id = randomUUID()
        ids.push(id)
        await pool.query(
          'INSERT INTO observe.dashboards(id,name,description,definition) VALUES($1,$2,$3,$4)',
          [
            id,
            `Contract Sensor ${String(index).padStart(3, '0')}`,
            'Synthetic SHMS dashboard',
            {
              panels: [],
              sections: [],
              variables: [],
              range: '1h',
              refresh: 0,
              importMetadata: {
                sourceDocument: 'PRIVATE_HEAVY_IMPORT'.repeat(1000),
                warnings: []
              }
            }
          ]
        )
      }

      for (const suffix of [
        '?page=0',
        '?limit=101',
        '?page=1&page=2',
        '?unknown=true',
        '?sort=definition'
      ]) {
        assert.equal(
          (await context.request.get(baseUrl + '/api/dashboards' + suffix)).status(),
          422
        )
      }

      assert.equal((await context.request.get(baseUrl + '/health')).status(), 200)
      assert.equal(
        (await context.request.get(baseUrl + '/api/data-sources/options?limit=1')).status(),
        422
      )
      const sourceOptions = (
        await (await context.request.get(baseUrl + '/api/data-sources/options')).json()
      ).data
      assert.ok(Array.isArray(sourceOptions))
      const pageTwo = (
        await (
          await context.request.get(
            baseUrl + '/api/dashboards?q=Contract%20Sensor&page=2&limit=10&sort=name&order=asc'
          )
        ).json()
      ).data
      assert.equal(pageTwo.pagination.total, 57)
      assert.equal(pageTwo.items[0].name, 'Contract Sensor 010')
      assert.equal(pageTwo.items.length, 10)
      assert.ok(!JSON.stringify(pageTwo).includes('PRIVATE_HEAVY_IMPORT'))
      const overview = (await (await context.request.get(baseUrl + '/api/overview')).json()).data
      assert.ok(overview.dashboards >= 57)
      assert.equal(overview.recent.length, 4)
      const page = await context.newPage()
      const detailRequests = []
      const issues = []
      page.on('pageerror', error => issues.push(error.message))
      page.on('request', (request) => {
        if (
          request.method() === 'GET'
          && /^\/api\/dashboards\/[a-f0-9-]+$/.test(new URL(request.url()).pathname)
        ) {
          detailRequests.push(request.url())
        }
      })
      await page.goto(baseUrl + '/dashboards')
      await page.getByRole('table').waitFor()
      assert.equal(detailRequests.length, 0)
      const response = page.waitForResponse((response) => {
        const url = new URL(response.url())

        return (
          url.pathname === '/api/dashboards'
          && url.searchParams.get('q') === 'Contract Sensor 056'
          && response.status() === 200
        )
      })
      await page.getByRole('textbox', { name: 'Search dashboards' }).fill('Contract Sensor 056')
      const search = (await (await response).json()).data
      assert.equal(search.pagination.total, 1)
      assert.equal(search.items[0].name, 'Contract Sensor 056')
      assert.equal(detailRequests.length, 0)
      await page
        .getByRole('link', {
          name: 'Contract Sensor 056',
          exact: true
        })
        .click()
      await page
        .getByRole('heading', {
          name: 'Contract Sensor 056',
          exact: true
        })
        .waitFor()
      assert.equal(detailRequests.length, 1)
      assert.deepEqual(issues, [])
    } finally {
      if (ids.length) {
        await pool.query('DELETE FROM observe.dashboards WHERE id=ANY($1::uuid[])', [ids])
      }

      await pool.end()
      await context.close()
      await browser.close()
    }
  }
)
