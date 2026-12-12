import { fulfillApi } from './support/api-fixture.mjs'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { baseUrl, launchOptions } from './environment.mjs'

async function openOperation(page, tag, id) {
  const section = page.locator('#operations-tag-' + tag)

  if ((await section.getAttribute('aria-expanded')) !== 'true') {
    await section.click()
  }

  const operation = page.locator('#operations-' + tag + '-' + id)

  if (!(await operation.locator('.try-out').count())) {
    await operation.locator('.opblock-summary').click()
  }

  return operation
}

test('Swagger serves the full local contract without initializing the application on desktop and mobile', async () => {
  const browser = await chromium.launch(launchOptions)

  try {
    for (const width of [1440, 390, 320]) {
      const context = await browser.newContext({
        viewport: {
          width,
          height: 900
        }
      })
      const apiCalls = []
      const external = []
      const errors = []
      await context.route('**/api/**', (route) => {
        if (new URL(route.request().url()).pathname.startsWith('/api/_nuxt_icon/')) {
          return route.continue()
        }

        apiCalls.push(route.request().url())

        return fulfillApi(route, {
          status: 401,
          json: { statusCode: 401 }
        })
      })
      await context.route('**/*', (route) => {
        if (new URL(route.request().url()).origin !== new URL(baseUrl).origin) {
          external.push(route.request().url())

          return route.abort()
        }

        return route.fallback()
      })
      const page = await context.newPage()
      page.on('pageerror', error => errors.push(error.message))
      const spec = await page.request.get(baseUrl + '/swagger.yml')
      assert.equal(spec.status(), 200)
      assert.match(spec.headers()['content-type'], /application\/yaml/)
      const yaml = await spec.text()
      assert.match(yaml, /openapi: ['"]?3\.1\.0/)
      assert.equal(
        [...yaml.matchAll(/\boperationId:/g)].length,
        [
          ...readFileSync(new URL('../../swagger.yml', import.meta.url), 'utf8').matchAll(
            /\boperationId:/g
          )
        ].length
      )
      assert.doesNotMatch(
        yaml,
        /users\/\{id\}\/permissions|UserPermissions|activity-logs\/events|ActivityInteractionInput|\bcreatedBy:|notifications\/read|NotificationReadInput|\breadAt:|\bunread:/
      )
      assert.ok(yaml.includes('text/event-stream'))
      await page.goto(baseUrl + '/swagger?url=https://external.example.test/override.yml')
      await page.locator('.swagger-ui .info .title').waitFor()
      await page.getByRole('status').waitFor({ state: 'hidden' })
      await page
        .locator('header')
        .getByRole('link', {
          name: 'Observed Swagger',
          exact: true
        })
        .waitFor()
      assert.equal(
        await page
          .locator('header')
          .getByRole('link', {
            name: 'Docs',
            exact: true
          })
          .getAttribute('href'),
        '/docs'
      )
      assert.equal(
        await page
          .locator('header')
          .getByRole('link', {
            name: 'Open Observed',
            exact: true
          })
          .count(),
        1
      )
      assert.match(await page.title(), /API reference.*Observed/)
      const declaredTags = yaml.split('\ntags:')[1]?.split('\npaths:')[0] || ''
      assert.equal(
        await page.locator('.opblock-tag').count(),
        [...declaredTags.matchAll(/\n {2}- name:/g)].length
      )
      assert.equal(await page.locator('.errors-wrapper').count(), 0)
      assert.equal(
        await page
          .getByRole('link', {
            name: 'swagger.yml',
            exact: true
          })
          .getAttribute('href'),
        '/swagger.yml'
      )
      assert.equal(await page.locator('#observe-navigation, #application-main').count(), 0)
      await page.evaluate(() => document.fonts.ready)
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        'Overflow at ' + width
      )
      await page.screenshot({
        path: '/tmp/observed-swagger-' + width + '.png',
        fullPage: true
      })
      assert.deepEqual(apiCalls, [])
      assert.deepEqual(external, [])
      assert.deepEqual(errors, [])
      await context.close()
    }
  } finally {
    await browser.close()
  }
})

test('Swagger sends only explicitly executed requests and keeps Bearer authorization in memory', async () => {
  const browser = await chromium.launch(launchOptions)

  try {
    const context = await browser.newContext()
    const calls = []
    await context.route('**/api/**', (route) => {
      if (new URL(route.request().url()).pathname.startsWith('/api/_nuxt_icon/')) {
        return route.continue()
      }

      calls.push({
        path: new URL(route.request().url()).pathname,
        headers: route.request().headers(),
        method: route.request().method()
      })

      return fulfillApi(route, {
        json: {
          id: '11111111-1111-4111-8111-111111111111',
          name: 'Synthetic user'
        }
      })
    })
    await context.route('**/health', route => fulfillApi(route, { json: { status: 'ok' } }))
    const page = await context.newPage()
    await page.goto(baseUrl + '/swagger')
    await page.locator('.swagger-ui .info .title').waitFor()
    assert.deepEqual(calls, [])
    await page.locator('.scheme-container .authorize').click()
    const bearer = page.locator('.auth-container').filter({ hasText: 'AccessBearer' })
    const token = 'SYNTHETIC_SWAGGER_TEST_TOKEN'
    await bearer.locator('input').fill(token)
    await bearer
      .getByRole('button', {
        name: 'Apply credentials',
        exact: true
      })
      .click()
    await page
      .locator('.dialog-ux')
      .getByRole('button', {
        name: 'Close',
        exact: true
      })
      .first()
      .click()
    const me = await openOperation(page, 'Authentication', 'getCurrentUser')
    await me
      .getByRole('button', {
        name: 'Try it out',
        exact: true
      })
      .click()
    await me
      .getByRole('button', {
        name: 'Execute',
        exact: true
      })
      .click()
    await me.locator('.response-col_status').filter({ hasText: '200' }).first().waitFor()
    assert.equal(calls.length, 1)
    assert.equal(calls[0].path, '/api/auth/me')
    assert.equal(calls[0].method, 'GET')
    assert.equal(calls[0].headers.authorization, 'Bearer ' + token)
    const health = await openOperation(page, 'Health', 'getHealth')
    await health
      .getByRole('button', {
        name: 'Try it out',
        exact: true
      })
      .click()
    await health
      .getByRole('button', {
        name: 'Execute',
        exact: true
      })
      .click()
    await health.locator('.response-col_status').filter({ hasText: '200' }).first().waitFor()
    await page.reload()
    await page.locator('.swagger-ui .info .title').waitFor()
    await page.locator('.scheme-container .authorize').click()
    const empty = page.locator('.auth-container').filter({ hasText: 'AccessBearer' })
    assert.equal(await empty.locator('input').inputValue(), '')
    assert.equal(
      await page.evaluate(
        value => JSON.stringify([localStorage, sessionStorage]).includes(value),
        token
      ),
      false
    )
    assert.equal(calls.length, 1)
    await context.close()
  } finally {
    await browser.close()
  }
})
