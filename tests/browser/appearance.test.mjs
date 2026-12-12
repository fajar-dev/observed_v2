import { fulfillApi } from './support/api-fixture.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { baseUrl, launchOptions } from './environment.mjs'

test('Appearance defaults to System, follows device changes, and remembers explicit choices across layouts', async () => {
  const browser = await chromium.launch(launchOptions)

  try {
    const context = await browser.newContext({
      viewport: {
        width: 1440,
        height: 1000
      },
      colorScheme: 'dark'
    })
    let signedIn = true
    await context.route('**/api/**', (route) => {
      const path = new URL(route.request().url()).pathname
        .replace('/api/', '')
        .replace(/^(data-sources|dashboard-folders)\/options$/, '$1')

      if (path === 'auth/time-zone') {
        return fulfillApi(route, { json: { timeZone: 'UTC' } })
      }

      if (path === 'auth/config') {
        return fulfillApi(route, {
          json: {
            setupRequired: false,
            providers: []
          }
        })
      }

      if (path === 'auth/session') {
        return fulfillApi(route, {
          json: {
            user: signedIn
              ? {
                  id: 'appearance-admin',
                  name: 'Administrator',
                  email: 'appearance@example.test',
                  role: 'admin',
                  enabled: true,
                  hasPassword: true
                }
              : null,
            canRefresh: false
          }
        })
      }

      if (path === 'notifications') {
        return fulfillApi(route, {
          json: {
            items: [],
            cursor: '0'
          }
        })
      }

      return fulfillApi(route, { json: [] })
    })
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    const theme = async (expected) => {
      await page.waitForFunction(
        value => document.documentElement.classList.contains(value),
        expected
      )
    }

    const openAppearance = async () => {
      const more = page.getByRole('button', {
        name: 'More options',
        exact: true
      })

      if (
        page.viewportSize().width < 1024
        && !['/docs', '/swagger'].includes(new URL(page.url()).pathname)
      ) {
        await more.click()
        await page
          .getByRole('menuitem', {
            name: 'Appearance',
            exact: true
          })
          .click()
      } else {
        await page
          .getByRole('button', {
            name: 'Appearance',
            exact: true
          })
          .click()
      }
    }

    const choose = async (value) => {
      await openAppearance()
      assert.deepEqual(await page.getByRole('menuitemcheckbox').allTextContents(), [
        'Light',
        'Dark',
        'System'
      ])
      await page
        .getByRole('menuitemcheckbox', {
          name: value,
          exact: true
        })
        .click()
    }

    const selected = async (value) => {
      await openAppearance()
      assert.equal(
        await page
          .getByRole('menuitemcheckbox', {
            name: value,
            exact: true
          })
          .getAttribute('aria-checked'),
        'true'
      )
      assert.equal(await page.locator('[role="menuitemcheckbox"][aria-checked="true"]').count(), 1)
      await page.keyboard.press('Escape')
      await page.keyboard.press('Escape')
    }

    await page.goto(baseUrl + '/')
    await theme('dark')
    await selected('System')
    await page.emulateMedia({ colorScheme: 'light' })
    await theme('light')
    await choose('Dark')
    await theme('dark')
    await page.reload()
    await theme('dark')
    await selected('Dark')
    await page
      .getByRole('button', {
        name: 'Collapse sidebar',
        exact: true
      })
      .click()
    await choose('Light')
    await theme('light')
    await page.emulateMedia({ colorScheme: 'dark' })
    await theme('light')
    await page.setViewportSize({
      width: 390,
      height: 844
    })
    await choose('System')
    await theme('dark')
    await page.screenshot({ path: '/tmp/observed-appearance-mobile.png' })
    await page.reload()
    await selected('System')

    for (const path of ['/docs', '/swagger']) {
      await page.goto(baseUrl + path)
      await selected('System')
      await choose('Light')
      await theme('light')
      await choose('System')
      await theme('dark')
    }

    await choose('Light')
    signedIn = false
    await page.goto(baseUrl + '/sign-in')
    await theme('light')
    assert.equal(
      await page
        .getByRole('button', {
          name: 'Appearance',
          exact: true
        })
        .count(),
      0
    )
    await page.emulateMedia({ colorScheme: 'dark' })
    await theme('light')
    assert.deepEqual(errors, [])
    await context.close()
  } finally {
    await browser.close()
  }
})
