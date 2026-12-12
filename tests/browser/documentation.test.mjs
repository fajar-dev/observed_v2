import { fulfillApi } from './support/api-fixture.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { baseUrl, launchOptions } from './environment.mjs'

const menuName = 'Documentation navigation'

test(
  'each panel guide has its own page and readable result and editor screenshots',
  { timeout: 120000 },
  async () => {
    const browser = await chromium.launch(launchOptions)
    const failures = []

    try {
      const page = await browser.newPage()
      page.on('pageerror', error => failures.push(error.message))
      await page.route('**/api/**', (route) => {
        if (new URL(route.request().url()).pathname.startsWith('/api/_nuxt_icon/')) {
          return route.continue()
        }

        failures.push(route.request().url())

        return fulfillApi(route, {
          status: 503,
          json: { statusMessage: 'Private API unavailable' }
        })
      })

      for (const width of [1440, 390]) {
        await page.setViewportSize({
          width,
          height: 960
        })
        await page.goto(baseUrl + '/docs/guides/panels/index')
        await page.getByRole('article').getByRole('table').getByRole('link').first().waitFor()
        const links = await page
          .getByRole('article')
          .getByRole('table')
          .getByRole('link')
          .evaluateAll(nodes => nodes.map(node => node.getAttribute('href')))
        assert.equal(links.length, 11)
        assert.equal(new Set(links).size, 11)

        for (const href of links) {
          await page.goto(new URL(href, baseUrl).href)
          const article = page.getByRole('article')
          await article
            .getByRole('heading', {
              name: 'Before saving',
              exact: true
            })
            .waitFor()
          const illustrations = article.getByRole('img')
          assert.equal(await illustrations.count(), 2)

          for (const illustration of await illustrations.all()) {
            await illustration.scrollIntoViewIfNeeded()
            await illustration.evaluate(node => node.decode())
            assert.ok(await illustration.evaluate(node => node.naturalWidth > 100))
            const bounds = await illustration.boundingBox()
            assert.ok(bounds.x >= 0 && bounds.width <= width)
          }

          assert.ok(
            await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)
          )
        }
      }

      assert.deepEqual(failures, [])
    } finally {
      await browser.close()
    }
  }
)

test('public documentation uses its own responsive layout without application chrome or private API requests', async () => {
  const browser = await chromium.launch(launchOptions)

  try {
    for (const width of [1440, 390, 320]) {
      const context = await browser.newContext({
        viewport: {
          width,
          height: 900
        }
      })
      const apiRequests = []
      await context.route('**/api/**', (route) => {
        if (new URL(route.request().url()).pathname.startsWith('/api/_nuxt_icon/')) {
          return route.continue()
        }

        apiRequests.push(new URL(route.request().url()).pathname)

        return fulfillApi(route, {
          status: 503,
          json: { statusMessage: 'Application API unavailable for this documentation test' }
        })
      })
      await context.addInitScript(() => {
        Object.defineProperty(navigator, 'clipboard', {
          configurable: true,
          value: {
            writeText: async (text) => {
              window.__documentationCopy = text
            },
            write: async (items) => {
              window.__documentationCopy = await (await items[0].getType('text/plain')).text()
            }
          }
        })
      })
      const page = await context.newPage()
      const errors = []
      page.on('pageerror', error => errors.push(error.message))
      page.on('console', (message) => {
        if (
          ['error', 'warning'].includes(message.type())
          && /SyntaxError|does not provide an export/.test(message.text())
        ) {
          errors.push(message.text())
        }
      })
      await page.goto(baseUrl + '/docs')
      await page
        .getByRole('heading', {
          name: 'Observed documentation',
          exact: true
        })
        .waitFor()
      assert.equal(await page.locator('#observe-navigation, #application-main').count(), 0)
      assert.ok((await page.getByRole('article').getByRole('table').count()) > 0)
      const swagger = page.locator('header').getByRole('link', {
        name: 'Swagger',
        exact: true
      })
      await swagger.waitFor()
      assert.equal(await swagger.getAttribute('href'), '/swagger')
      const brandBounds = await page
        .getByRole('link', {
          name: 'Observed documentation',
          exact: true
        })
        .boundingBox()
      const swaggerBounds = await swagger.boundingBox()
      assert.ok(
        brandBounds.x + brandBounds.width <= swaggerBounds.x,
        'Header branding must not overlap actions'
      )
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
      assert.equal(
        await page
          .getByRole('button', {
            name: 'Notifications',
            exact: true
          })
          .count(),
        0
      )
      assert.equal(
        await page
          .getByRole('link', {
            name: 'Open Observed',
            exact: true
          })
          .count(),
        1
      )
      assert.equal(
        await page.locator('header').getByRole('textbox', { name: 'Search documentation' }).count(),
        0
      )
      await page.screenshot({
        path: `/tmp/observed-documentation-index-${width}.png`,
        fullPage: false
      })

      if (width < 1024) {
        await page
          .getByRole('button', {
            name: 'Open documentation navigation',
            exact: true
          })
          .click()
      }

      const navigation = page.getByRole('navigation', {
        name: menuName,
        exact: true
      })
      const search = navigation.getByRole('textbox', { name: 'Search documentation' })
      await search.fill('no-document-matches-this')
      await navigation.getByText('No matching documents.', { exact: true }).waitFor()
      await search.fill('first administrator')
      await navigation
        .getByRole('link', {
          name: 'Getting started',
          exact: true
        })
        .click()
      await page
        .getByRole('article')
        .getByRole('heading', {
          name: 'First administrator',
          exact: true
        })
        .waitFor()

      if (width < 1024) {
        await page
          .getByRole('dialog', {
            name: 'Documentation',
            exact: true
          })
          .waitFor({ state: 'hidden' })
      }

      if (width >= 1024) {
        const toc = page.getByRole('navigation', {
          name: 'On this page',
          exact: true
        })
        await toc
          .getByRole('link', {
            name: 'Existing users',
            exact: true
          })
          .click()
        await page.waitForFunction(() => location.hash === '#existing-users')
        await page.waitForFunction(() => window.scrollY > 0)
      }

      await page
        .getByRole('article')
        .getByRole('link', {
          name: 'local installation',
          exact: true
        })
        .click()
      await page
        .getByRole('heading', {
          name: 'Local installation',
          exact: true
        })
        .waitFor()
      await page.getByRole('article').getByText('bun run dev', { exact: true }).waitFor()
      await page
        .getByRole('button', {
          name: 'Copy page',
          exact: true
        })
        .click()
      await page.waitForFunction(() =>
        window.__documentationCopy?.startsWith('# Local installation')
      )
      await page
        .getByRole('button', {
          name: 'Copy code to clipboard',
          exact: true
        })
        .first()
        .click()
      await page.waitForFunction(
        () =>
          window.__documentationCopy?.trim()
          === 'bun install --frozen-lockfile\ncp .env.example .env\nopenssl rand -base64 32'
      )
      await page.screenshot({
        path: `/tmp/observed-documentation-${width}.png`,
        fullPage: false
      })
      const bounds = await page.evaluate(() => ({
        width: innerWidth,
        scroll: document.documentElement.scrollWidth
      }))
      assert.ok(bounds.scroll <= bounds.width + 1, JSON.stringify(bounds))
      await page.goto(baseUrl + '/docs/guides/panels-and-queries')
      const screenshot = page.getByRole('article').getByRole('img', {
        name: 'Panel editor with query preview, InfluxDB query text and visualization-specific options',
        exact: true
      })
      await screenshot.scrollIntoViewIfNeeded()
      await screenshot.waitFor()
      await page.waitForFunction(() => {
        const image = document.querySelector('article img')

        return image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0
      })
      assert.ok(
        new URL(await screenshot.getAttribute('src'), baseUrl).origin === new URL(baseUrl).origin
      )
      const imageLink = screenshot.locator('..')
      assert.equal(await imageLink.getAttribute('target'), '_blank')
      assert.equal(await imageLink.getAttribute('href'), await screenshot.getAttribute('src'))
      const imageBounds = await screenshot.boundingBox()
      assert.ok(imageBounds.width <= width && imageBounds.x >= 0)
      await page.screenshot({ path: `/tmp/observed-documentation-guide-${width}.png` })
      await page.goto(baseUrl + '/docs/architecture/overview')
      await page.getByRole('article').locator('svg').first().waitFor()
      await page.reload()
      await page.getByRole('article').locator('svg').first().waitFor()
      await page.goto(baseUrl + '/docs/examples/query')
      await page
        .getByRole('heading', {
          name: 'query.json',
          exact: true
        })
        .waitFor()
      await page.getByRole('article').locator('pre code').waitFor()
      JSON.parse(await page.getByRole('article').locator('pre code').innerText())
      await page.goto(baseUrl + '/docs/not-a-document')
      await page
        .getByRole('heading', {
          name: 'Page not found',
          exact: true
        })
        .waitFor()
      await page
        .getByRole('button', {
          name: 'Back to documentation',
          exact: true
        })
        .click()
      await page
        .getByRole('heading', {
          name: 'Observed documentation',
          exact: true
        })
        .waitFor()
      assert.deepEqual(errors, [])
      assert.deepEqual(apiRequests, [])
      await context.close()
    }
  } finally {
    await browser.close()
  }
})

test(
  'complete user manuals render all local screenshots on desktop and mobile without private API requests',
  { timeout: 120000 },
  async () => {
    const browser = await chromium.launch(launchOptions)
    const errors = []
    const requests = []

    try {
      const context = await browser.newContext()
      await context.route('**/api/**', (route) => {
        if (new URL(route.request().url()).pathname.startsWith('/api/_nuxt_icon/')) {
          return route.continue()
        }

        requests.push(route.request().url())

        return fulfillApi(route, {
          status: 503,
          json: { statusMessage: 'Private API must not be required by user guides' }
        })
      })
      const page = await context.newPage()
      page.on('pageerror', error => errors.push(error.message))

      for (const width of [1440, 390]) {
        await page.setViewportSize({
          width,
          height: 960
        })

        for (const [slug, title] of [
          ['user-manual', 'Complete user guide'],
          ['dashboard-design', 'Dashboard design and sensor maps'],
          ['daily-monitoring', 'Daily monitoring and handover'],
          ['activity-log', 'Activity log']
        ]) {
          await page.goto(baseUrl + '/docs/guides/' + slug)
          await page
            .getByRole('heading', {
              name: title,
              exact: true
            })
            .waitFor()
          const article = page.getByRole('article')
          const images = article.getByRole('img')
          assert.ok((await images.count()) > 0)

          for (const image of await images.all()) {
            await image.scrollIntoViewIfNeeded()
            await image.evaluate(node => node.decode())
            assert.ok(await image.evaluate(node => node.naturalWidth > 0))
            const bounds = await image.boundingBox()
            assert.ok(bounds.x >= 0 && bounds.width <= width)
            assert.equal(
              new URL(await image.getAttribute('src'), baseUrl).origin,
              new URL(baseUrl).origin
            )
          }

          assert.ok(
            await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)
          )
          await page.evaluate(() => window.scrollTo(0, 0))
          await page.screenshot({ path: `/tmp/observed-${slug}-${width}.png` })
        }
      }

      assert.deepEqual(requests, [])
      assert.deepEqual(errors, [])
      await context.close()
    } finally {
      await browser.close()
    }
  }
)

test('panel customization guide exposes operator examples and readable screenshots on desktop and mobile', async () => {
  const browser = await chromium.launch(launchOptions)

  try {
    for (const width of [1440, 390]) {
      const page = await browser.newPage({
        viewport: {
          width,
          height: 1000
        }
      })
      const errors = []
      page.on('pageerror', error => errors.push(error.message))
      await page.goto(baseUrl + '/docs/guides/panel-editor')
      await page
        .getByRole('heading', {
          name: 'Customize a panel step by step',
          exact: true
        })
        .waitFor()
      await page
        .getByRole('heading', {
          name: 'Create threshold rules with operators',
          exact: true
        })
        .waitFor()

      for (const name of [
        'Palette inheritance and per-query colors in the panel editor',
        'Explicit threshold operators, priority actions and resulting color ranges'
      ]) {
        const illustration = page.getByRole('img', {
          name,
          exact: true
        })
        await illustration.scrollIntoViewIfNeeded()
        await illustration.evaluate(image => image.decode())
        assert.ok(await illustration.evaluate(image => image.naturalWidth > 1000))
      }

      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
      assert.deepEqual(errors, [])
      await page.close()
    }
  } finally {
    await browser.close()
  }
})

test(
  'authentication overview and provider guides render complete local illustrations without private API access',
  { timeout: 120000 },
  async () => {
    const browser = await chromium.launch(launchOptions)
    const calls = []
    const errors = []

    try {
      const context = await browser.newContext()
      await context.route('**/api/**', (route) => {
        if (new URL(route.request().url()).pathname.startsWith('/api/_nuxt_icon/')) {
          return route.continue()
        }

        calls.push(route.request().url())

        return fulfillApi(route, {
          status: 503,
          json: { statusMessage: 'Private API unavailable in public guide test' }
        })
      })
      const page = await context.newPage()
      page.on('pageerror', e => errors.push(e.message))

      for (const width of [1440, 390]) {
        await page.setViewportSize({
          width,
          height: 960
        })

        for (const [path, title] of [
          ['authentication', 'Authentication settings and company SSO'],
          ['authentication/google', 'Configure Google sign-in'],
          ['authentication/microsoft', 'Configure Microsoft sign-in'],
          ['authentication/saml', 'Configure SAML sign-in'],
          ['authentication/oidc', 'Configure custom OIDC sign-in']
        ]) {
          await page.goto(baseUrl + '/docs/settings/' + path)
          const article = page.getByRole('article')
          await page
            .getByRole('heading', {
              name: title,
              exact: true
            })
            .waitFor()
          await article.waitFor()
          const images = article.getByRole('img')
          assert.ok((await images.count()) > 0)

          for (const image of await images.all()) {
            await image.scrollIntoViewIfNeeded()
            await image.evaluate(img => img.decode())
            const bounds = await image.boundingBox()
            assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width + 1)
            assert.equal(
              new URL(await image.getAttribute('src'), baseUrl).origin,
              new URL(baseUrl).origin
            )
          }

          assert.ok(
            await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)
          )
        }
      }

      assert.deepEqual(calls, [])
      assert.deepEqual(errors, [])
    } finally {
      await browser.close()
    }
  }
)
