import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { baseUrl, launchOptions } from './environment.mjs'

const connection = process.env.COLLECTION_TEST_DATABASE_URL

test(
  'real application pages stay free of browser errors and warnings across themes and viewport sizes',
  {
    skip: !connection,
    timeout: 120000
  },
  async () => {
    assert.ok(new URL(connection).pathname.endsWith('_test'))
    const browser = await chromium.launch(launchOptions)
    const context = await browser.newContext()

    try {
      const configuration = (await (await context.request.get(baseUrl + '/api/auth/config')).json())
        .data
      const login = await context.request.post(
        baseUrl + '/api/auth/' + (configuration.setupRequired ? 'setup' : 'sign-in'),
        {
          data: {
            name: 'Catalog QA',
            email: 'catalog@example.test',
            password: 'Isolated-catalog-password-123!'
          }
        }
      )
      assert.equal(login.status(), 200)
      const page = await context.newPage()
      const issues = []
      page.on('pageerror', error =>
        issues.push({
          url: page.url(),
          message: error.message
        })
      )
      page.on('console', (message) => {
        if (['error', 'warning'].includes(message.type())) {
          issues.push({
            url: page.url(),
            message: message.text()
          })
        }
      })

      for (const [width, colorScheme] of [
        [1440, 'light'],
        [390, 'dark']
      ]) {
        await page.setViewportSize({
          width,
          height: 1000
        })
        await page.emulateMedia({ colorScheme })

        for (const path of [
          '/',
          '/dashboards',
          '/alerts',
          '/settings',
          '/settings?section=alert-hooks',
          '/users',
          '/profile',
          '/docs/architecture/overview',
          '/swagger'
        ]) {
          await page.goto(baseUrl + path, { waitUntil: 'load' })
          await page.locator('main').first().waitFor()

          if (path === '/swagger') {
            await page.locator('.swagger-ui .info .title').waitFor()
          } else if (path.startsWith('/docs/')) {
            await page.locator('article svg').first().waitFor()
          } else {
            await page.waitForTimeout(500)
          }

          assert.ok(
            await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
            path + ' page overflow'
          )
        }
      }

      assert.deepEqual(issues, [])
    } finally {
      await context.close()
      await browser.close()
    }
  }
)
