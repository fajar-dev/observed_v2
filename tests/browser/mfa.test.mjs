import { test } from 'node:test'
import assert from 'node:assert/strict'
import { TOTP } from 'otpauth'
import { chromium } from 'playwright-core'
import { baseUrl, launchOptions } from './environment.mjs'

async function enterAuthenticatorCode(container, value, paste = false) {
  const inputs = container
    .getByRole('group', {
      name: 'Authenticator code',
      exact: true
    })
    .locator('input[data-slot="base"]')
  assert.equal(await inputs.count(), 6)

  if (paste) {
    await inputs.first().evaluate((element, code) => {
      const clipboardData = new DataTransfer()
      clipboardData.setData('text', code)
      element.dispatchEvent(
        new ClipboardEvent('paste', {
          clipboardData,
          bubbles: true,
          cancelable: true
        })
      )
    }, value)
  } else {
    for (let index = 0; index < value.length; index++) {
      await inputs.nth(index).fill(value[index])
    }
  }

  assert.equal(
    (await inputs.evaluateAll(elements => elements.map(element => element.value))).join(''),
    value
  )
}

const connection = process.env.MFA_TEST_DATABASE_URL

test(
  'optional MFA enrolls in Profile, gates password sign-in, replaces recovery codes and reports user status',
  {
    skip: !connection,
    timeout: 180000
  },
  async () => {
    assert.ok(new URL(connection).pathname.endsWith('_test'))
    const browser = await chromium.launch(launchOptions)
    const password = 'browser-mfa-test-password'
    const email = 'browser-mfa@example.test'

    try {
      const context = await browser.newContext({
        viewport: {
          width: 1440,
          height: 1000
        },
        acceptDownloads: true
      })
      const guest = await browser.newContext()
      const api = async (client, path, method = 'GET', data, status = 200) => {
        const response = await client.request.fetch(baseUrl + '/api/' + path, {
          method,
          ...(data === undefined ? {} : { data })
        })
        assert.equal(response.status(), status, path + ': ' + (await response.text()))

        return (await response.json()).data
      }

      const session = await api(context, 'auth/setup', 'POST', {
        name: 'MFA analyst',
        email,
        password
      })
      assert.equal(session.user.mfaEnabled, false)
      const viewer = await api(context, 'users', 'POST', {
        name: 'Viewer',
        email: 'mfa-viewer@example.test',
        password,
        role: 'viewer',
        enabled: true,
        mfaEnabled: true
      })
      assert.equal(viewer.mfaEnabled, false, 'MFA is not an administrator-assigned user field')
      const otherSession = await browser.newContext()
      await api(otherSession, 'auth/sign-in', 'POST', {
        email,
        password
      })
      await otherSession.close()
      const rememberClient = await browser.newContext()

      for (const rememberMe of [false, true]) {
        await api(rememberClient, 'auth/sign-in', 'POST', {
          email: 'mfa-viewer@example.test',
          password,
          rememberMe
        })

        for (const cookie of (await rememberClient.cookies()).filter(cookie =>
          cookie.name.startsWith('observe_')
        )) {
          assert.equal(cookie.expires > 0, rememberMe, cookie.name)
        }

        await api(rememberClient, 'auth/refresh', 'POST')

        for (const cookie of (await rememberClient.cookies()).filter(cookie =>
          cookie.name.startsWith('observe_')
        )) {
          assert.equal(cookie.expires > 0, rememberMe, 'Rotated ' + cookie.name)
        }

        await api(rememberClient, 'auth/sign-out', 'POST')
      }

      await rememberClient.close()
      const page = await context.newPage()

      async function submitPassword(rememberMe = false, currentPassword = password) {
        await page.goto(baseUrl + '/sign-in')
        await page.getByLabel('Email', { exact: true }).fill(email)
        await page.getByLabel('Password', { exact: true }).fill(currentPassword)
        await page
          .getByRole('checkbox', {
            name: 'Remember me',
            exact: true
          })
          .setChecked(rememberMe)
        await page
          .getByRole('button', {
            name: 'Sign in',
            exact: true
          })
          .click()
      }

      const errors = []
      page.on('pageerror', error => errors.push(error.message))
      await page.goto(baseUrl + '/profile')
      const activeSessions = page.getByRole('region', {
        name: 'Active sessions',
        exact: true
      })
      await activeSessions
        .getByRole('button', {
          name: 'Revoke',
          exact: true
        })
        .nth(1)
        .waitFor()
      await page
        .getByRole('button', {
          name: 'Set up authenticator',
          exact: true
        })
        .click()
      const dialog = page.getByRole('dialog')
      await dialog.getByLabel('Current password', { exact: true }).fill(password)
      await dialog
        .getByRole('button', {
          name: 'Continue',
          exact: true
        })
        .click()
      await dialog.getByAltText('Authenticator setup QR code').waitFor()
      const secret = await dialog
        .getByLabel('Authenticator setup key', { exact: true })
        .inputValue()
      assert.ok(secret.length >= 32)
      const totp = new TOTP({ secret })
      await page.screenshot({ path: '/tmp/observed-mfa-enroll-desktop.png' })
      await page.setViewportSize({
        width: 390,
        height: 844
      })
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await enterAuthenticatorCode(dialog, '012345', true)
      const enrollmentInputs = dialog
        .getByRole('group', {
          name: 'Authenticator code',
          exact: true
        })
        .locator('input[data-slot="base"]')
      await enrollmentInputs.nth(2).fill('')
      assert.deepEqual(
        await enrollmentInputs.evaluateAll(elements => elements.map(element => element.value)),
        ['0', '1', '', '3', '4', '5']
      )
      await enterAuthenticatorCode(dialog, totp.generate())
      await dialog
        .getByRole('button', {
          name: 'Enable MFA',
          exact: true
        })
        .click()
      await dialog.getByLabel('Recovery codes', { exact: true }).locator('code').first().waitFor()
      const codes = await dialog
        .getByLabel('Recovery codes', { exact: true })
        .locator('code')
        .allTextContents()
      assert.equal(codes.length, 10)
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        dialog
          .getByRole('button', {
            name: 'Download codes',
            exact: true
          })
          .click()
      ])
      assert.equal(download.suggestedFilename(), 'observed-recovery-codes.txt')
      const contents = await download.createReadStream()
      let text = ''

      for await (const chunk of contents) {
        text += chunk.toString()
      }

      assert.ok(codes.every(code => text.includes(code)))
      await page.screenshot({ path: '/tmp/observed-mfa-recovery-mobile.png' })
      await dialog
        .getByRole('button', {
          name: 'I saved my codes',
          exact: true
        })
        .click()
      await dialog.waitFor({ state: 'hidden' })
      await activeSessions
        .getByRole('button', {
          name: 'Revoke',
          exact: true
        })
        .first()
        .waitFor()
      await activeSessions
        .getByRole('button', {
          name: 'Revoke',
          exact: true
        })
        .nth(1)
        .waitFor({ state: 'hidden' })
      assert.equal(
        await activeSessions
          .getByRole('button', {
            name: 'Revoke',
            exact: true
          })
          .count(),
        1
      )
      assert.deepEqual(await api(context, 'auth/mfa'), {
        enabled: true,
        hasPassword: true,
        recoveryCodesRemaining: 10
      })
      await page.setViewportSize({
        width: 1440,
        height: 1000
      })
      await page.goto(baseUrl + '/users')
      const row = page.getByRole('row').filter({ hasText: email })
      await row.getByText('Enabled', { exact: true }).last().waitFor()
      assert.equal((await row.getByRole('cell').nth(3).innerText()).trim(), 'Enabled')
      await page.screenshot({ path: '/tmp/observed-mfa-users-desktop.png' })
      assert.equal(
        (await api(context, 'users')).items.find(user => user.id === session.user.id).mfaEnabled,
        true
      )
      await page.goto(baseUrl + '/profile')
      await page
        .getByRole('button', {
          name: 'New recovery codes',
          exact: true
        })
        .waitFor()
      await page.screenshot({ path: '/tmp/observed-mfa-profile-desktop.png' })

      const begin = await guest.request.post(baseUrl + '/api/auth/sign-in', {
        data: {
          email,
          password
        }
      })
      const challenge = (await begin.json()).data
      assert.equal(challenge.mfaRequired, true)
      assert.equal('accessToken' in challenge, false)
      assert.equal(begin.headers()['set-cookie'], undefined)
      await api(guest, 'auth/me', 'GET', undefined, 401)
      await api(guest, 'auth/mfa/verify', 'POST', {
        challengeToken: challenge.challengeToken,
        code: codes[0]
      })
      await api(
        guest,
        'auth/mfa/verify',
        'POST',
        {
          challengeToken: challenge.challengeToken,
          code: codes[1]
        },
        401
      )
      assert.equal((await api(context, 'auth/mfa')).recoveryCodesRemaining, 9)

      await api(context, 'auth/sign-out', 'POST')
      await submitPassword(true)
      await page
        .getByRole('heading', {
          name: 'Verify your sign-in',
          exact: true
        })
        .waitFor()
      await page.setViewportSize({
        width: 390,
        height: 844
      })
      await page.screenshot({ path: '/tmp/observed-mfa-sign-in-mobile.png' })
      assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1))
      await enterAuthenticatorCode(page, totp.generate({ timestamp: Date.now() + 30000 }), true)
      await page
        .getByRole('button', {
          name: 'Verify and sign in',
          exact: true
        })
        .click()
      await page.waitForURL(baseUrl + '/')
      assert.ok(
        (await context.cookies()).find(cookie => cookie.name === 'observe_refresh').expires > 0
      )
      await api(context, 'auth/refresh', 'POST')
      assert.ok(
        (await context.cookies()).find(cookie => cookie.name === 'observe_refresh').expires > 0
      )
      await api(context, 'auth/sign-out', 'POST')
      await submitPassword()
      await page
        .getByRole('button', {
          name: 'Use a recovery code',
          exact: true
        })
        .click()
      await page.getByLabel('Recovery code', { exact: true }).fill(codes[1])
      await page
        .getByRole('button', {
          name: 'Verify and sign in',
          exact: true
        })
        .click()
      await page.waitForURL(baseUrl + '/')
      assert.equal(
        (await context.cookies()).find(cookie => cookie.name === 'observe_refresh').expires,
        -1
      )
      await api(context, 'auth/refresh', 'POST')
      assert.equal(
        (await context.cookies()).find(cookie => cookie.name === 'observe_refresh').expires,
        -1
      )
      assert.equal((await api(context, 'auth/mfa')).recoveryCodesRemaining, 8)
      await page.goto(baseUrl + '/profile')
      await page
        .getByRole('button', {
          name: 'New recovery codes',
          exact: true
        })
        .click()
      await dialog.getByLabel('Current password', { exact: true }).fill(password)
      await dialog
        .getByRole('button', {
          name: 'Use a recovery code',
          exact: true
        })
        .click()
      const unusedRecovery = Array.from({ length: 11 }, (_, index) =>
        index.toString(16).padStart(20, '0').match(/.{5}/g).join('-')
      ).find(value => !codes.includes(value))
      assert.ok(unusedRecovery)
      let proofRequests = 0
      let unexpectedRefreshes = 0
      const trackProof = (request) => {
        const path = new URL(request.url()).pathname

        if (path.endsWith('/auth/mfa/recovery-codes') && request.method() === 'POST') {
          proofRequests++
        }

        if (path.endsWith('/auth/refresh')) {
          unexpectedRefreshes++
        }
      }

      page.on('request', trackProof)
      await dialog.getByLabel('Recovery code', { exact: true }).fill(unusedRecovery)
      const [rejected] = await Promise.all([
        page.waitForResponse(
          response =>
            response.url().endsWith('/auth/mfa/recovery-codes') && response.status() === 401
        ),
        dialog
          .getByRole('button', {
            name: 'Generate codes',
            exact: true
          })
          .click()
      ])
      await page.getByText('MFA action failed', { exact: true }).waitFor()
      assert.equal(rejected.headers()['www-authenticate'], undefined)
      assert.equal(new URL(page.url()).pathname, '/profile')
      assert.equal(proofRequests, 1, 'Invalid proof must not be retried')
      assert.equal(unexpectedRefreshes, 0, 'An invalid code does not expire a valid session')
      assert.equal((await api(context, 'auth/me')).id, session.user.id)
      page.off('request', trackProof)
      await dialog.getByLabel('Recovery code', { exact: true }).fill(codes[2])
      await dialog
        .getByRole('button', {
          name: 'Generate codes',
          exact: true
        })
        .click()
      await dialog.getByLabel('Recovery codes', { exact: true }).locator('code').first().waitFor()
      const fresh = await dialog
        .getByLabel('Recovery codes', { exact: true })
        .locator('code')
        .allTextContents()
      assert.equal(fresh.length, 10)
      await dialog
        .getByRole('button', {
          name: 'I saved my codes',
          exact: true
        })
        .click()
      await api(guest, 'auth/me', 'GET', undefined, 401)
      await page
        .getByRole('button', {
          name: 'Turn off MFA',
          exact: true
        })
        .click()
      await dialog.getByLabel('Current password', { exact: true }).fill(password)
      await dialog
        .getByRole('button', {
          name: 'Use a recovery code',
          exact: true
        })
        .click()
      await dialog.getByLabel('Recovery code', { exact: true }).fill(fresh[0])
      await dialog
        .getByRole('button', {
          name: 'Turn off MFA',
          exact: true
        })
        .click()
      await page
        .getByRole('button', {
          name: 'Set up authenticator',
          exact: true
        })
        .waitFor()
      assert.equal(
        (await api(context, 'users')).items.find(user => user.id === session.user.id).mfaEnabled,
        false
      )
      await api(context, 'auth/sign-out', 'POST')
      await submitPassword()
      await page.waitForURL(baseUrl + '/')
      await page.getByText('MFA is not enabled', { exact: true }).waitFor()
      const reminder = page.locator('li[data-state="open"]').filter({
        has: page.locator('[data-slot="title"]').filter({ hasText: 'MFA is not enabled' })
      })
      assert.equal(await reminder.getByRole('button').count(), 2)
      assert.equal(
        await reminder
          .getByRole('button', {
            name: 'Close',
            exact: true
          })
          .count(),
        0
      )
      await page.mouse.move(0, 0)
      await page.waitForTimeout(6200)
      assert.equal(await reminder.isVisible(), true, 'MFA reminders must not expire automatically')
      await reminder
        .getByRole('button', {
          name: 'Remind me later',
          exact: true
        })
        .click()
      await reminder.waitFor({ state: 'hidden' })
      assert.equal(new URL(page.url()).pathname, '/')
      assert.equal((await api(context, 'auth/mfa')).enabled, false)
      await page.goto(baseUrl + '/profile')
      await page.reload()
      await page
        .getByRole('button', {
          name: 'Set up authenticator',
          exact: true
        })
        .waitFor()
      assert.equal(await page.getByText('MFA is not enabled', { exact: true }).count(), 0)
      await api(context, 'auth/refresh', 'POST')
      assert.equal(await page.getByText('MFA is not enabled', { exact: true }).count(), 0)
      await api(context, 'auth/sign-out', 'POST')
      await submitPassword()
      await page.waitForURL(baseUrl + '/')
      await page.getByText('MFA is not enabled', { exact: true }).waitFor()
      await reminder
        .getByRole('button', {
          name: 'Activate MFA',
          exact: true
        })
        .click()
      await page.waitForURL(url => url.pathname === '/profile')
      await page
        .getByRole('dialog', {
          name: 'Set up authenticator',
          exact: true
        })
        .waitFor()
      await dialog.getByLabel('Current password', { exact: true }).waitFor()
      await page.screenshot({ path: '/tmp/observed-mfa-reminder-with-setup.png' })
      assert.equal(await reminder.isVisible(), true, 'Activate MFA must not dismiss the reminder')
      await dialog
        .getByRole('button', {
          name: 'Cancel',
          exact: true
        })
        .click()
      assert.equal(
        (await api(context, 'auth/mfa')).enabled,
        false,
        'Opening setup must not enable MFA'
      )
      await api(context, 'auth/sign-out', 'POST')
      await submitPassword()
      await page.waitForURL(baseUrl + '/')
      await page.getByText('MFA is not enabled', { exact: true }).waitFor()
      await page.screenshot({ path: '/tmp/observed-mfa-login-reminder.png' })
      await reminder
        .getByRole('button', {
          name: 'Remind me later',
          exact: true
        })
        .click()
      await page.goto(baseUrl + '/profile')
      let profileSaves = 0
      page.on('request', (request) => {
        if (request.method() === 'PUT' && new URL(request.url()).pathname === '/api/auth/profile') {
          profileSaves++
        }
      })
      const newPassword = 'updated-browser-mfa-password'
      await page.getByLabel('Current password', { exact: true }).fill(password)
      await page.getByLabel('New password', { exact: true }).fill(newPassword)
      await page.getByLabel('Repeat new password', { exact: true }).fill('different-new-password')

      for (const label of ['current password', 'new password', 'repeat new password']) {
        await page
          .getByRole('button', {
            name: 'Show ' + label,
            exact: true
          })
          .click()
        await page
          .getByRole('button', {
            name: 'Hide ' + label,
            exact: true
          })
          .click()
      }

      await page
        .getByRole('button', {
          name: 'Save changes',
          exact: true
        })
        .click()
      await page.getByText('Passwords do not match.', { exact: true }).waitFor()
      assert.equal(profileSaves, 0)
      await page.getByLabel('Repeat new password', { exact: true }).fill(newPassword)
      await page.getByLabel('Repeat new password', { exact: true }).blur()
      await page.getByText('Passwords do not match.', { exact: true }).waitFor({ state: 'hidden' })
      await page
        .getByRole('button', {
          name: 'Save changes',
          exact: true
        })
        .click()
      await page.waitForURL(url => url.pathname === '/sign-in')
      assert.equal(profileSaves, 1)
      await submitPassword(false, newPassword)
      await page.waitForURL(baseUrl + '/')
      await page.getByText('MFA is not enabled', { exact: true }).waitFor()

      assert.deepEqual(errors, [])
      await context.close()
      await guest.close()
    } finally {
      await browser.close()
    }
  }
)
