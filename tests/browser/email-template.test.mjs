import { fulfillApi } from './support/api-fixture.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { chromium } from 'playwright-core'
import { launchOptions } from './environment.mjs'

const examples = JSON.parse(
  execFileSync(
    'bun',
    [
      '--tsconfig-override',
      '.nuxt/tsconfig.server.json',
      '-e',
      String.raw`
  import { formatAlertNotification } from './server/features/alerts/application/format-alert-notification';
  const rule = { name: 'Metric latency above threshold', summary: 'Check the latest readings and metric connection.\nReview the alert history before taking action.', severity: 'warning', operator: 'gt', threshold: 0.5 };
  const time = '2026-11-24T03:30:00.000Z';
  const build = (input, state, value, example = false, source = 'Service metrics') => formatAlertNotification(input, { state, value, time }, source, { example, recipient: 'johndoe@example.com' });
  console.log(JSON.stringify({
    firing: build(rule, 'firing', 0.75), recovered: build(rule, 'normal', 0.25), example: build(rule, 'firing', 0.75, true),
    minimal: build({ name: 'Queue depth', operator: 'lte', threshold: 0.000001 }, 'normal', null),
    long: build({ ...rule, name: 'Metric'.repeat(24), summary: 'Measurement'.repeat(80), threshold: 100000000000000 }, 'firing', 100000000000001, false, 'Source'.repeat(24))
  }));
`
    ],
    { encoding: 'utf8' }
  )
)

test(
  'alert email layouts stay consistent, readable with a logo and recipient footer on desktop and mobile',
  { timeout: 60000 },
  async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      const logo =
        'https://res.cloudinary.com/do8klrf5z/image/upload/v1795765045/logo-full_ypfg5v.png'
      const context = await browser.newContext({ offline: true })
      await context.route(logo, route =>
        fulfillApi(route, {
          contentType: 'image/png',
          body: readFileSync('public/logo-full.png')
        })
      )
      const page = await context.newPage()
      const errors = []
      const requests = []
      page.on('pageerror', error => errors.push(error.message))
      page.on('request', request => requests.push(request.url()))

      for (const width of [1440, 1024, 640, 360, 320]) {
        await page.setViewportSize({
          width,
          height: 1000
        })
        const geometry = {}

        for (const [name, example] of Object.entries(examples)) {
          await page.setContent(example.html)
          assert.equal(
            await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
            true,
            name + ' horizontal overflow'
          )
          assert.equal(await page.locator('script, link, iframe').count(), 0)
          assert.equal(
            await page
              .getByRole('img', {
                name: 'AMTI',
                exact: true
              })
              .count(),
            1
          )
          const footer = page.locator('[data-email-section="footer"]')
          assert.ok((await footer.innerText()).includes('Sent to johndoe@example.com by Observed.'))
          assert.equal(await page.getByRole('heading', { level: 1 }).count(), 1)
          const frame = await page.locator('[data-email-section="frame"]').boundingBox()
          const footerBounds = await footer.boundingBox()
          assert.ok(footerBounds.y >= frame.y + frame.height - 1, 'Footer must be outside the card')
          assert.ok(frame.x >= 0 && frame.x + frame.width <= width)
          const expectedWidth = Math.min(640, width - 24)
          assert.ok(
            Math.abs(frame.width - expectedWidth) < 1,
            'Card grows up to its desktop width and fits narrow panes'
          )
          assert.ok(Math.abs(frame.x - (width - expectedWidth) / 2) < 1, 'Card stays centered')
          assert.ok(Math.abs(footerBounds.width - frame.width) < 1, 'Footer follows the card width')
          assert.ok(Math.abs(footerBounds.x - frame.x) < 1, 'Footer aligns with the card')
          const values = page.locator('[data-email-section="metrics"] td')
          const left = await values.nth(0).boundingBox()
          const right = await values.nth(1).boundingBox()
          assert.equal(left.y, right.y)
          assert.ok(Math.abs(left.width - right.width) < 1)
          assert.ok(left.x < right.x)
          assert.ok(right.x - left.x <= 180, 'Threshold stays grouped with the current value')

          if (name === 'firing' || name === 'recovered') {
            geometry[name] = {
              x: frame.x,
              width: frame.width,
              heading: await page.getByRole('heading', { level: 1 }).evaluate(element => ({
                fontSize: getComputedStyle(element).fontSize,
                fontWeight: getComputedStyle(element).fontWeight
              })),
              metricHeight: left.height
            }
            await page.screenshot({ path: `/tmp/observed-email-${name}-${width}.png` })
          }

          if (name === 'example') {
            assert.equal(
              await page
                .getByText('Example notification. Synthetic data; no action required.', {
                  exact: true
                })
                .count(),
              0
            )
          }

          if (name === 'minimal') {
            assert.equal(await page.locator('[data-email-section="summary"]').count(), 0)
          }

          if (name === 'long') {
            const metadata = page.getByRole('table', {
              name: 'Alert details',
              exact: true
            })
            assert.equal(
              await metadata.evaluate(element => element.scrollWidth <= element.clientWidth + 1),
              true
            )
          }
        }

        assert.deepEqual(
          geometry.firing,
          geometry.recovered,
          'Status must not change the layout or typography'
        )
      }

      assert.deepEqual(errors, [])
      assert.ok(requests.length > 0 && requests.every(url => url === logo))
      const blocked = await browser.newContext({
        offline: true,
        viewport: {
          width: 320,
          height: 1000
        }
      })
      const fallback = await blocked.newPage()
      await fallback.setContent(examples.firing.html)
      assert.equal(
        await fallback
          .getByRole('img', {
            name: 'AMTI',
            exact: true
          })
          .evaluate(image => image.naturalWidth),
        0
      )
      assert.equal(
        await fallback.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        true
      )
      assert.ok(
        (await fallback.locator('[data-email-section="footer"]').innerText()).includes(
          'Sent to johndoe@example.com by Observed.'
        )
      )
    } finally {
      await browser.close()
    }
  }
)
