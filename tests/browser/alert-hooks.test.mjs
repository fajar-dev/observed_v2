import { fulfillApi } from './support/api-fixture.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { chromium } from 'playwright-core'
import { baseUrl, launchOptions } from './environment.mjs'
import { state } from './fixtures.mjs'

test('Email and Telegram hooks own recipients while alert rules select one, both, or in-app delivery', async () => {
  const browser = await chromium.launch(launchOptions)

  try {
    for (const width of [1440, 390]) {
      const context = await browser.newContext({
        viewport: {
          width,
          height: 1000
        }
      })
      const hooks = []
      const savedRules = []
      const requests = []
      const errors = []
      await context.route('**/api/**', async (route) => {
        const request = route.request()
        const path = new URL(request.url()).pathname
          .replace('/api/', '')
          .replace(/^(data-sources|dashboard-folders)\/options$/, '$1')

        if (path === 'auth/time-zone') {
          return fulfillApi(route, { json: { timeZone: 'UTC' } })
        }

        if (path === 'auth/session') {
          return fulfillApi(route, {
            json: {
              user: {
                id: randomUUID(),
                name: 'Administrator',
                email: 'admin@example.test',
                role: 'admin',
                enabled: true,
                mfaEnabled: true
              },
              canRefresh: false
            }
          })
        }

        if (path === 'alert-hooks' && request.method() === 'POST') {
          const body = request.postDataJSON()
          requests.push(body)
          const { password, botToken, ...settings } = body
          const hook = {
            ...settings,
            id: randomUUID(),
            hasSecret: Boolean(password || botToken)
          }
          hooks.push(hook)

          return fulfillApi(route, { json: hook })
        }

        if (path === 'alert-hooks') {
          return fulfillApi(route, { json: hooks })
        }

        if (path === 'alert-hooks/options') {
          return fulfillApi(route, {
            json: hooks.map(hook => ({
              id: hook.id,
              name: hook.name,
              type: hook.type,
              recipientCount: (hook.recipients ?? hook.chatIds).length
            }))
          })
        }

        if (path === 'alert-rules' && request.method() === 'POST') {
          const rule = {
            ...request.postDataJSON(),
            id: randomUUID()
          }
          savedRules.push(rule)

          return fulfillApi(route, { json: rule })
        }

        if (path === 'alert-rules') {
          return fulfillApi(route, { json: savedRules })
        }

        if (path === 'data-sources') {
          return fulfillApi(route, { json: [state.source] })
        }

        if (path === 'notifications') {
          return fulfillApi(route, {
            json: {
              items: [],
              events: [],
              cursor: '0'
            }
          })
        }

        if (path === 'notifications/stream') {
          return fulfillApi(route, {
            contentType: 'text/event-stream',
            body: 'event: notifications\ndata: {"items":[],"events":[],"cursor":"0"}\n\n'
          })
        }

        return fulfillApi(route, { json: [] })
      })
      const page = await context.newPage()
      page.on('pageerror', error => errors.push(error.message))
      const select = async (scope, label, option) => {
        await scope
          .getByRole('combobox', {
            name: new RegExp('^' + label)
          })
          .click()
        await page
          .getByRole('option', {
            name: option,
            exact: true
          })
          .click()
      }

      const tag = async (scope, label, values) => {
        const input = scope.getByRole('textbox', { name: new RegExp('^' + label) })

        for (const value of values) {
          await input.fill(value)
          await input.press('Enter')
        }
      }

      await page.goto(baseUrl + '/configuration?section=alert-hooks')
      await page
        .getByRole('button', {
          name: 'Add alert hook',
          exact: true
        })
        .first()
        .click()
      let dialog = page.getByRole('dialog', {
        name: 'Add alert hook',
        exact: true
      })
      await dialog.getByRole('textbox', { name: /^Name/ }).fill('Monitoring email')
      await tag(dialog, 'Email recipients', ['analyst@example.test', 'owner@example.test'])
      await dialog.getByRole('textbox', { name: /^SMTP host/ }).fill('smtp.example.test')
      await dialog.getByRole('textbox', { name: /^Sender email/ }).fill('alerts@example.test')
      await page.screenshot({ path: `/tmp/observed-email-hook-${width}.png` })
      await dialog
        .getByRole('button', {
          name: 'Save',
          exact: true
        })
        .click()
      await dialog.waitFor({ state: 'hidden' })
      assert.deepEqual(requests[0].recipients, ['analyst@example.test', 'owner@example.test'])
      await page
        .getByRole('button', {
          name: 'Add alert hook',
          exact: true
        })
        .first()
        .click()
      dialog = page.getByRole('dialog', {
        name: 'Add alert hook',
        exact: true
      })
      await select(dialog, 'Delivery type', 'Telegram')
      await dialog.getByRole('textbox', { name: /^Name/ }).fill('Monitoring Telegram')
      await dialog.getByLabel(/^Bot token/).fill('123456789:EXAMPLE_TOKEN_NOT_VALID_1234567890')
      await tag(dialog, 'Chat IDs', ['-1001234567890', '@example_channel'])
      await page.screenshot({ path: `/tmp/observed-telegram-hook-${width}.png` })
      await dialog
        .getByRole('button', {
          name: 'Save',
          exact: true
        })
        .click()
      await dialog.waitFor({ state: 'hidden' })
      assert.deepEqual(requests[1].chatIds, ['-1001234567890', '@example_channel'])
      await page.goto(baseUrl + '/alerts?new=1')
      dialog = page.getByRole('dialog', {
        name: 'New alert rule',
        exact: true
      })
      await dialog.waitFor()
      await dialog
        .getByRole('button', {
          name: 'Rule settings',
          exact: true
        })
        .click()
      await dialog
        .getByRole('button', {
          name: 'Save rule',
          exact: true
        })
        .click()
      const ruleName = dialog.getByRole('textbox', { name: /^Rule name/ })
      await ruleName.waitFor()
      assert.equal(
        await dialog
          .getByRole('button', {
            name: 'Rule settings',
            exact: true
          })
          .getAttribute('aria-expanded'),
        'true'
      )
      await ruleName.fill('Strain threshold')

      for (const name of [
        'Query',
        'Alert condition',
        'Rule settings',
        'Evaluation',
        'Notifications'
      ]) {
        const group = dialog.getByRole('button', {
          name,
          exact: true
        })
        assert.equal(await group.getAttribute('aria-expanded'), 'true')
        await group.click()
        assert.equal(await group.getAttribute('aria-expanded'), 'false')
        await group.click()
      }

      assert.equal(await ruleName.inputValue(), 'Strain threshold')
      await dialog
        .getByRole('tab', {
          name: 'Code',
          exact: true
        })
        .click()
      await dialog
        .getByRole('textbox', {
          name: 'Query',
          exact: true
        })
        .fill('from(bucket: "sensors") |> range(start: -15m)')
      await select(dialog, 'Delivery method', 'Email')
      await dialog
        .getByRole('combobox', {
          name: /^Email hook/
        })
        .waitFor()
      assert.equal(
        await dialog
          .getByRole('combobox', {
            name: /^Telegram hook/
          })
          .count(),
        0
      )
      await select(dialog, 'Delivery method', 'Telegram')
      await dialog
        .getByRole('combobox', {
          name: /^Telegram hook/
        })
        .waitFor()
      assert.equal(
        await dialog
          .getByRole('combobox', {
            name: /^Email hook/
          })
          .count(),
        0
      )
      await select(dialog, 'Delivery method', 'In-app only')
      assert.equal(await dialog.getByRole('combobox', { name: /hook/ }).count(), 0)
      await select(dialog, 'Delivery method', 'Email + Telegram')
      await select(dialog, 'Email hook', 'Monitoring email')
      await select(dialog, 'Telegram hook', 'Monitoring Telegram')
      assert.equal(
        await dialog.getByRole('textbox', { name: /Email recipients|Chat IDs/ }).count(),
        0
      )
      await dialog
        .getByRole('button', {
          name: 'Save rule',
          exact: true
        })
        .click()
      await dialog.waitFor({ state: 'hidden' })
      assert.deepEqual(savedRules[0].delivery, {
        method: 'both',
        emailHookId: hooks[0].id,
        telegramHookId: hooks[1].id
      })
      assert.equal('emailRecipients' in savedRules[0], false)
      assert.deepEqual(errors, [])
      await context.close()
    }
  } finally {
    await browser.close()
  }
})
