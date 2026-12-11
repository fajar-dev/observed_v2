import { fulfillApi } from './support/api-fixture.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { baseUrl, launchOptions } from './environment.mjs'

test('authentication controls fit all supported viewport sizes', async () => {
  const browser = await chromium.launch({ ...launchOptions })

  try {
    const viewports = [
      [1920, 1080],
      [1600, 900],
      [1440, 900],
      [1366, 768],
      [1280, 720],
      [1280, 600],
      [1024, 768],
      [1024, 600],
      [768, 1024],
      [768, 600],
      [430, 932],
      [390, 844],
      [375, 667],
      [360, 640],
      [320, 568],
      [844, 390],
      [667, 375],
      [568, 320],
      [390, 400],
      [375, 420]
    ]

    for (const scenario of ['local', 'providers', 'setup']) {
      const ctx = await browser.newContext({
        viewport: {
          width: 1600,
          height: 900
        }
      })
      await ctx.route('**/api/**', (route) => {
        const path = new URL(route.request().url()).pathname
          .replace('/api/', '')
          .replace(/^(data-sources|dashboard-folders)\/options$/, '$1')

        if (path === 'auth/time-zone') {
          return fulfillApi(route, { json: { timeZone: 'UTC' } })
        }

        if (path === 'auth/session') {
          return fulfillApi(route, {
            json: {
              user: null,
              canRefresh: false
            }
          })
        }

        if (path === 'auth/config') {
          return fulfillApi(route, {
            json: {
              company: 'AMTI',
              setupRequired: scenario === 'setup',
              providers:
                scenario === 'providers'
                  ? [
                      {
                        id: 'google',
                        name: 'Google',
                        kind: 'google'
                      },
                      {
                        id: 'microsoft',
                        name: 'Microsoft',
                        kind: 'microsoft'
                      },
                      {
                        id: 'oidc',
                        name: 'Company OIDC',
                        kind: 'oidc'
                      },
                      {
                        id: 'saml',
                        name: 'Company SAML',
                        kind: 'saml'
                      }
                    ]
                  : []
            }
          })
        }

        return fulfillApi(route, {
          status: 401,
          json: { statusMessage: 'Authentication required' }
        })
      })
      const page = await ctx.newPage()
      const errors = []
      page.on('pageerror', e => errors.push(e.message))
      page.on('console', (message) => {
        if (['warning', 'error'].includes(message.type())) {
          errors.push(message.text())
        }
      })
      await page.goto(baseUrl + '/sign-in', { waitUntil: 'load' })
      await page
        .getByRole('heading', {
          name: scenario === 'setup' ? 'Set up Observed' : 'Welcome back.',
          exact: true
        })
        .waitFor()
      await page.evaluate(() => document.fonts.ready)

      if (scenario === 'local') {
        const formBounds = await page.locator('.auth-entry').boundingBox()
        const bannerBounds = await page.locator('.auth-story').boundingBox()
        assert.ok(formBounds.x + formBounds.width <= bannerBounds.x)
        assert.ok(bannerBounds.y > 0 && bannerBounds.x + bannerBounds.width < 1600)
        assert.equal(await page.locator('.auth-story').getByRole('list').count(), 0)
        assert.equal(await page.locator('.auth-sensor-charts svg').count(), 5)

        const preview = page.locator('.auth-sensor-charts')
        assert.deepEqual(
          await preview
            .locator(':scope > div > div')
            .evaluateAll(rows => rows.map(row => row.children.length)),
          [2, 3]
        )
        const readings = await preview.innerText()
        assert.equal(
          await preview.evaluate(element => element.getAnimations({ subtree: true }).length),
          0
        )
        await page.waitForTimeout(1400)
        assert.equal(await preview.innerText(), readings)

        for (const width of [1440, 390]) {
          await page.setViewportSize({
            width,
            height: 900
          })
          await page.evaluate(
            () =>
              new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
          )
          await page.screenshot({ path: '/tmp/observed-auth-redesign-' + width + '.png' })
        }
      }

      for (const [width, height] of viewports) {
        await page.setViewportSize({
          width,
          height
        })
        await page.waitForTimeout(70)

        for (const validation of [false, true]) {
          if (validation) {
            await page
              .getByRole('button', {
                name: scenario === 'setup' ? 'Create administrator' : 'Sign in',
                exact: true
              })
              .click()
          }

          const result = await page.evaluate(() => {
            const els = [
              ...document.querySelectorAll(
                '.auth-entry input,.auth-entry button,.auth-entry a,.auth-entry label,.auth-entry [role="alert"],#auth-title'
              )
            ].filter(el => el.getBoundingClientRect().height > 0)

            return {
              width: innerWidth,
              height: innerHeight,
              scrollHeight: document.documentElement.scrollHeight,
              scrollWidth: document.documentElement.scrollWidth,
              violations: els.flatMap((el) => {
                const r = el.getBoundingClientRect()

                return r.top < 0
                  || r.bottom > innerHeight + 1
                  || r.left < 0
                  || r.right > innerWidth + 1
                  ? [
                      {
                        name: el.getAttribute('name') || el.textContent,
                        top: r.top,
                        bottom: r.bottom,
                        left: r.left,
                        right: r.right
                      }
                    ]
                  : []
              })
            }
          })
          assert.ok(
            result.scrollHeight <= height + 1 && result.scrollWidth <= width + 1,
            scenario + ' document scroll ' + JSON.stringify(result)
          )
          assert.deepEqual(
            result.violations,
            [],
            scenario + ' ' + width + 'x' + height + ' validation=' + validation
          )
        }

        await page.evaluate(() => window.scrollTo(0, 999))
        assert.equal(await page.evaluate(() => scrollY), 0)
      }

      const tokens = await page.locator('input[name="email"]').evaluate(el => ({
        height: el.getBoundingClientRect().height,
        radius: getComputedStyle(el).borderRadius,
        font: getComputedStyle(el).fontFamily,
        fontSize: getComputedStyle(el).fontSize
      }))
      assert.equal(tokens.height, 36)
      assert.equal(tokens.radius, '6px')
      assert.ok(tokens.font.includes('Inter'))
      assert.equal(tokens.fontSize, '14px')
      const title = await page.locator('#auth-title').evaluate(element => ({
        font: getComputedStyle(element).fontFamily,
        weight: getComputedStyle(element).fontWeight
      }))
      assert.ok(title.font.includes('Manrope'))
      assert.equal(title.weight, '600')
      assert.deepEqual(errors, [])
      await ctx.close()
    }
  } finally {
    await browser.close()
  }
})
