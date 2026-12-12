import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { chromium } from 'playwright-core'
import { baseUrl, launchOptions } from './environment.mjs'
import { fulfillApi } from './support/api-fixture.mjs'

const actor = {
  id: randomUUID(),
  name: 'Jordan Lee',
  email: 'jordan@example.test',
  role: 'admin'
}

test('activity page searches and filters server pages, shows detail and remains usable on mobile', async () => {
  const browser = await chromium.launch(launchOptions)

  try {
    const context = await browser.newContext({
      viewport: {
        width: 1440,
        height: 960
      }
    })
    const entries = Array.from({ length: 57 }, (_, index) => ({
      id: randomUUID(),
      occurredAt: new Date(Date.UTC(2026, 11, 8, 0, index)).toISOString(),
      actor:
        index === 56
          ? {
              type: 'external',
              name: 'External System'
            }
          : {
              ...actor,
              name: index === 4 ? 'Special Engineer' : actor.name
            },
      area: index % 2 ? 'dashboard' : 'account',
      action: 'update',
      changes: [
        {
          field: 'name',
          before: 'Original sensor view',
          after: 'Updated sensor view',
          redacted: false
        },
        {
          field: 'password',
          before: null,
          after: null,
          redacted: true
        }
      ],
      resourceId: randomUUID(),
      method: 'PUT',
      route: '/api/dashboards/:id',
      status: index % 3 ? 200 : 403,
      outcome: index % 3 ? 'success' : 'failure'
    })).reverse()
    const requests = []
    const paths = []
    await context.route('**/api/**', (route) => {
      const url = new URL(route.request().url())
      const path = url.pathname.slice(5)
      paths.push(path)

      if (path === 'config') {
        return fulfillApi(route, { json: { timeZone: 'UTC' } })
      }

      if (path === 'auth/session') {
        return fulfillApi(route, {
          json: {
            user: {
              ...actor,
              enabled: true,
              realtimeAlertToasts: false
            },
            canRefresh: false
          }
        })
      }

      if (path === 'notifications/stream') {
        return fulfillApi(route, {
          contentType: 'text/event-stream',
          body: 'event: notifications\ndata: {"items":[],"events":[],"cursor":"0"}\n\n'
        })
      }

      if (path === 'activity-logs') {
        requests.push(Object.fromEntries(url.searchParams))
        const q = (url.searchParams.get('q') || '').toLowerCase()
        const filtered = entries.filter(
          item =>
            item.actor.name.toLowerCase().includes(q)
            && (!url.searchParams.get('area') || item.area === url.searchParams.get('area'))
            && (!url.searchParams.get('outcome')
              || item.outcome === url.searchParams.get('outcome'))
        )
        const page = Number(url.searchParams.get('page') || 1)
        const limit = Number(url.searchParams.get('limit') || 10)

        return fulfillApi(route, {
          json: {
            items: filtered.slice((page - 1) * limit, page * limit),
            pagination: {
              page,
              limit,
              total: filtered.length,
              totalPages: Math.ceil(filtered.length / limit)
            }
          }
        })
      }

      return fulfillApi(route, {
        json: {
          items: [],
          pagination: {
            page: 1,
            limit: 10,
            total: 0,
            totalPages: 0
          },
          cursor: '0'
        }
      })
    })
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.goto(baseUrl + '/settings?section=activity-log')
    await page
      .getByRole('heading', {
        name: 'Settings',
        exact: true
      })
      .waitFor()
    await page
      .getByRole('button', {
        name: 'Activity actions',
        exact: true
      })
      .first()
      .waitFor()
    assert.equal(
      await page
        .getByRole('button', {
          name: 'Refresh',
          exact: true
        })
        .count(),
      0
    )
    assert.equal(
      await page.getByRole('table').getByRole('columnheader').first().innerText(),
      'Actor'
    )
    assert.equal(
      await page.getByRole('table').getByRole('columnheader').last().innerText(),
      'Actions'
    )
    assert.equal(await page.getByRole('table').locator('tbody tr').count(), 10)
    await page
      .getByRole('cell', {
        name: 'External System',
        exact: true
      })
      .waitFor()
    await page.screenshot({ path: '/tmp/observed-activity-external.png' })
    assert.equal(
      await page
        .getByRole('tab', {
          name: 'Activity log',
          exact: true
        })
        .getAttribute('aria-selected'),
      'true'
    )
    assert.ok(!paths.includes('data-sources') && !paths.includes('alert-hooks'))
    assert.equal(await page.locator('nav a[href="/activity"]').count(), 0)
    await page
      .getByRole('button', {
        name: 'Activity actions',
        exact: true
      })
      .first()
      .click()
    await page
      .getByRole('menuitem', {
        name: 'Activity details',
        exact: true
      })
      .click()
    const detail = page.getByRole('dialog', {
      name: 'Activity details',
      exact: true
    })
    await detail.waitFor()
    assert.ok((await detail.innerText()).includes('/api/dashboards/:id'))
    assert.equal((await detail.innerText()).includes('undefined'), false)
    await detail.getByText('Original sensor view', { exact: true }).waitFor()
    await detail.getByText('Updated sensor view', { exact: true }).waitFor()
    await detail.getByText('Value hidden for privacy', { exact: true }).waitFor()
    await detail
      .getByRole('button', {
        name: 'Close',
        exact: true
      })
      .click()
    await page
      .getByRole('textbox', { name: 'Search actors, actions or resources' })
      .fill('Special Engineer')
    await page.getByRole('cell', { name: /Special Engineer/ }).waitFor()
    await page.waitForFunction(() => document.querySelectorAll('tbody tr').length === 1)
    assert.equal(await page.getByRole('table').locator('tbody tr').count(), 1)
    assert.ok(requests.some(query => query.q === 'Special Engineer' && query.page === '1'))
    await page.getByRole('textbox', { name: 'Search actors, actions or resources' }).fill('')
    await page
      .getByRole('combobox', {
        name: 'Result',
        exact: true
      })
      .click()
    await page
      .getByRole('option', {
        name: 'Failed',
        exact: true
      })
      .click()
    await page.getByText('Showing 1–10 of 19 records', { exact: true }).waitFor()
    assert.ok(requests.some(query => query.outcome === 'failure'))

    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({
        width,
        height: 960
      })
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
    }

    await page.setViewportSize({
      width: 1440,
      height: 960
    })
    await page
      .getByRole('tab', {
        name: 'Data sources',
        exact: true
      })
      .click()
    await page
      .getByRole('textbox', {
        name: 'Search data sources',
        exact: true
      })
      .waitFor()
    assert.equal(new URL(page.url()).pathname, '/settings')
    await page
      .getByRole('tab', {
        name: 'Alert Hooks',
        exact: true
      })
      .click()
    await page
      .getByRole('button', {
        name: 'Add alert hook',
        exact: true
      })
      .first()
      .waitFor()
    assert.equal(new URL(page.url()).searchParams.get('section'), 'alert-hooks')
    await page
      .getByRole('tab', {
        name: 'Activity log',
        exact: true
      })
      .click()
    await page.getByRole('table').waitFor()
    await page.reload()
    await page.getByRole('table').waitFor()
    assert.equal(
      await page
        .getByRole('tab', {
          name: 'Activity log',
          exact: true
        })
        .getAttribute('aria-selected'),
      'true'
    )
    assert.deepEqual(errors, [])
    await context.close()
  } finally {
    await browser.close()
  }
})

const database = process.env.ACTIVITY_TEST_DATABASE_URL

test(
  'live activity captures login and committed changes with before/after details, excludes noise and protects secrets',
  {
    skip: !database,
    timeout: 90000
  },
  async () => {
    assert.ok(new URL(database).pathname.endsWith('_test'))
    const browser = await chromium.launch(launchOptions)

    try {
      const admin = await browser.newContext()
      const config = (await (await admin.request.get(baseUrl + '/api/auth/config')).json()).data
      assert.equal(config.setupRequired, true, 'Use a fresh isolated activity database')
      const login = await admin.request.post(baseUrl + '/api/auth/setup', {
        data: {
          name: 'Audit QA',
          email: 'audit@example.test',
          password: 'Isolated-activity-password-123!'
        }
      })
      assert.equal(login.status(), 200)
      const adminUser = (await login.json()).data.user
      const folder = await admin.request.post(baseUrl + '/api/dashboard-folders', {
        data: { name: 'Activity structure' }
      })
      assert.equal(folder.status(), 200)
      const newUser = await admin.request.post(baseUrl + '/api/users', {
        data: {
          name: 'Audit Viewer',
          email: 'activity-viewer@example.test',
          password: 'Isolated-viewer-password-123!',
          role: 'viewer',
          enabled: true
        }
      })
      assert.equal(newUser.status(), 200)
      const viewer = await browser.newContext()
      const signedIn = await viewer.request.post(baseUrl + '/api/auth/sign-in', {
        data: {
          email: 'activity-viewer@example.test',
          password: 'Isolated-viewer-password-123!'
        }
      })
      assert.equal(signedIn.status(), 200)
      const viewerUser = (await signedIn.json()).data.user
      assert.equal((await viewer.request.get(baseUrl + '/api/overview')).status(), 200)
      assert.equal((await viewer.request.get(baseUrl + '/api/activity-logs')).status(), 403)
      assert.equal(
        (
          await viewer.request.put(baseUrl + '/api/dashboards/' + randomUUID(), { data: {} })
        ).status(),
        403
      )
      assert.equal(
        (
          await viewer.request.post(baseUrl + '/api/activity-logs/events', {
            data: { action: 'exportPng' }
          })
        ).status(),
        403
      )
      const folderData = (await folder.json()).data
      const edited = await admin.request.put(
        baseUrl + '/api/users/' + (await newUser.json()).data.id,
        {
          data: {
            name: 'Updated Audit Viewer',
            email: 'activity-viewer@example.test',
            role: 'viewer',
            enabled: true
          }
        }
      )
      assert.equal(edited.status(), 200)
      assert.equal(
        (await admin.request.delete(baseUrl + '/api/dashboard-folders/' + folderData.id)).status(),
        204
      )
      assert.equal((await viewer.request.post(baseUrl + '/api/auth/sign-out')).status(), 200)
      const failed = await viewer.request.post(baseUrl + '/api/auth/sign-in', {
        data: {
          email: 'activity-viewer@example.test',
          password: 'INCORRECT-SECRET-PASSWORD'
        }
      })
      assert.equal(failed.status(), 401)
      const logs = (
        await (await admin.request.get(baseUrl + '/api/activity-logs?limit=100')).json()
      ).data
      assert.ok(
        logs.items.some(item => item.action === 'create' && item.resourceId === adminUser.id)
      )
      assert.ok(
        logs.items.some(item => item.action === 'signIn' && item.actor?.id === viewerUser.id)
      )
      assert.ok(
        logs.items.some(
          item =>
            item.action === 'delete'
            && item.resourceId === folderData.id
            && item.changes.some(
              change =>
                change.field === 'name'
                && change.before === 'Activity structure'
                && change.after === null
            )
        )
      )
      assert.ok(
        logs.items.some(
          item =>
            item.action === 'update'
            && item.resourceId === viewerUser.id
            && item.changes.some(
              change =>
                change.field === 'name'
                && change.before === 'Audit Viewer'
                && change.after === 'Updated Audit Viewer'
            )
        )
      )
      assert.ok(
        logs.items.some(
          item => item.action === 'signIn' && item.status === 401 && item.actor === null
        )
      )
      assert.ok(
        logs.items.every(item => ['signIn', 'create', 'update', 'delete'].includes(item.action))
      )
      assert.ok(
        !logs.items.some(
          item =>
            item.route === '/api/overview'
            || item.status === 403
            || item.route === '/api/activity-logs/events'
            || item.route === '/api/auth/sign-out'
        )
      )
      const text = JSON.stringify(logs)

      for (const secret of [
        'Isolated-activity-password',
        'Isolated-viewer-password',
        'INCORRECT-SECRET-PASSWORD',
        'accessToken',
        'refreshToken'
      ]) {
        assert.ok(!text.includes(secret))
      }

      assert.equal((await admin.request.get(baseUrl + '/api/activity-logs?page=0')).status(), 422)
      assert.equal((await admin.request.delete(baseUrl + '/api/activity-logs')).status(), 403)
      assert.equal(
        (await admin.request.get(baseUrl + '/api/activity-logs?actorId=' + viewerUser.id)).status(),
        200
      )
      await admin.close()
      await viewer.close()
    } finally {
      await browser.close()
    }
  }
)
