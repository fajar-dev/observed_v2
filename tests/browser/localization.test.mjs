import { fulfillApi } from './support/api-fixture.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { baseUrl, launchOptions } from './environment.mjs'
import { state } from './fixtures.mjs'

test(
  'language defaults to English and persists across layouts without changing user content or routes',
  { timeout: 120000 },
  async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      const context = await browser.newContext({
        viewport: {
          width: 1440,
          height: 1000
        },
        locale: 'id-ID'
      })
      let signedIn = true
      await context.route('**/api/**', (route) => {
        const path = new URL(route.request().url()).pathname
          .replace('/api/', '')
          .replace(/^(data-sources|dashboard-folders)\/options$/, '$1')

        if (path === 'auth/time-zone') {
          return fulfillApi(route, { json: { timeZone: 'UTC' } })
        }

        if (path === 'auth/session') {
          return fulfillApi(route, {
            json: {
              user: signedIn
                ? {
                    id: '963ff20c-d0c2-45dc-96bd-215c2570d108',
                    name: 'Administrator',
                    email: 'admin@example.test',
                    role: 'admin',
                    enabled: true,
                    hasPassword: true
                  }
                : null,
              canRefresh: false
            }
          })
        }

        if (path === 'auth/config') {
          return fulfillApi(route, {
            json: {
              setupRequired: false,
              providers: []
            }
          })
        }

        if (path === 'overview') {
          return fulfillApi(route, {
            json: {
              dashboards: 1,
              activeRules: 0,
              firingRules: 0,
              alertHooks: 0,
              dataSources: 1,
              recent: [
                {
                  id: state.dashboard.id,
                  name: 'My custom dashboard',
                  description: state.dashboard.description,
                  folder: state.dashboard.folder,
                  revision: 1,
                  updatedAt: state.dashboard.updatedAt
                }
              ]
            }
          })
        }

        if (path === 'dashboards') {
          return fulfillApi(route, {
            json: [
              {
                ...state.dashboard,
                name: 'My custom dashboard'
              }
            ]
          })
        }

        if (path === 'data-sources') {
          return fulfillApi(route, { json: [state.source] })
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
      page.on('console', (message) => {
        if (/not found.*locale|message compilation|intlify/i.test(message.text())) {
          errors.push(message.text())
        }
      })
      const selectLanguage = async (button, language) => {
        const more = page.getByRole('button', { name: /^(More options|Opsi lainnya)$/ })

        if (await more.isVisible()) {
          await more.click()
          await page
            .getByRole('menuitem', {
              name: button,
              exact: true
            })
            .click()
        } else {
          await page
            .getByRole('button', {
              name: button,
              exact: true
            })
            .click()
        }

        await page
          .getByRole('menuitemcheckbox', {
            name: language,
            exact: true
          })
          .click()
        await page.waitForFunction(
          code => document.documentElement.lang === code,
          language === 'English' ? 'en' : 'id'
        )
      }

      await page.goto(baseUrl + '/')
      await page
        .getByRole('button', {
          name: 'Language',
          exact: true
        })
        .waitFor()
      assert.equal(await page.locator('html').getAttribute('lang'), 'en')
      await selectLanguage('Language', 'Bahasa Indonesia')
      await page.getByText('Selamat datang kembali, Administrator', { exact: true }).waitFor()
      await page
        .getByRole('button', {
          name: 'Akses cepat',
          exact: true
        })
        .waitFor()
      await page.getByText('My custom dashboard', { exact: true }).waitFor()
      await page
        .getByRole('button', {
          name: 'Tampilan',
          exact: true
        })
        .click()
      await page
        .getByRole('menuitemcheckbox', {
          name: 'Sistem',
          exact: true
        })
        .waitFor()
      await page.keyboard.press('Escape')
      await page.reload()
      await page
        .getByRole('button', {
          name: 'Bahasa',
          exact: true
        })
        .waitFor()
      assert.equal(await page.evaluate(() => localStorage.getItem('observed-language')), 'id')
      await page.goto(baseUrl + '/settings')
      await page
        .getByRole('button', {
          name: 'Tambah sumber data',
          exact: true
        })
        .click()
      await page.getByRole('dialog').getByText('Nama', { exact: true }).waitFor()
      await page
        .getByRole('button', {
          name: 'Simpan sumber data',
          exact: true
        })
        .waitFor()
      await page.keyboard.press('Escape')
      await page.setViewportSize({
        width: 320,
        height: 844
      })
      await page
        .getByRole('button', {
          name: 'Opsi lainnya',
          exact: true
        })
        .waitFor()
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await page
        .getByRole('navigation', { name: 'Navigasi seluler' })
        .getByRole('link', {
          name: 'Pengaturan',
          exact: true
        })
        .waitFor()

      for (const link of await page
        .getByRole('navigation', { name: 'Navigasi seluler' })
        .getByRole('link')
        .all()) {
        const label = await link.locator('span[title]').boundingBox()
        const bounds = await link.boundingBox()
        assert.ok(label.x >= bounds.x && label.x + label.width <= bounds.x + bounds.width + 1)
      }

      await selectLanguage('Bahasa', 'English')
      assert.equal(new URL(page.url()).pathname, '/settings')
      await page.goto(baseUrl + '/docs')
      await selectLanguage('Language', 'Bahasa Indonesia')
      await page
        .getByRole('button', {
          name: 'Bahasa',
          exact: true
        })
        .waitFor()
      signedIn = false
      await page.goto(baseUrl + '/sign-in')
      await page
        .getByRole('heading', {
          name: 'Selamat datang kembali.',
          exact: true
        })
        .waitFor()
      await page
        .getByRole('button', {
          name: 'Masuk',
          exact: true
        })
        .click()
      await page.getByText('Masukkan kata sandi Anda.', { exact: true }).waitFor()
      await page
        .getByText('Masuk ke dashboard pemantauan sensor Anda.', {
          exact: true
        })
        .waitFor()
      await page.reload()
      await page
        .getByRole('heading', {
          name: 'Selamat datang kembali.',
          exact: true
        })
        .waitFor()
      assert.equal(
        await page
          .getByRole('button', {
            name: 'Bahasa',
            exact: true
          })
          .count(),
        0
      )
      assert.equal(
        await page
          .getByRole('button', {
            name: 'Appearance',
            exact: true
          })
          .count(),
        0
      )
      assert.equal(await page.locator('html').getAttribute('lang'), 'id')
      assert.deepEqual(errors, [])
    } finally {
      await browser.close()
    }
  }
)
