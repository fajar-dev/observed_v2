import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createServer } from 'node:http'
import pg from 'pg'
import { chromium } from 'playwright-core'
import { baseUrl, launchOptions } from './environment.mjs'
import { state } from './fixtures.mjs'

const connection = process.env.ROLE_TEST_DATABASE_URL

test(
  'all roles share monitoring content while writes and administration follow the role matrix',
  {
    skip: !connection,
    timeout: 120000
  },
  async () => {
    assert.ok(new URL(connection).pathname.endsWith('_test'))
    const pool = new pg.Pool({ connectionString: connection })
    const browser = await chromium.launch(launchOptions)
    const upstream = createServer((request, response) => {
      request.resume()
      request.on('end', () => {
        response.writeHead(200, { 'content-type': 'text/csv' })
        response.end(
          '#datatype,string,long,dateTime:RFC3339,double\n,result,table,_time,_value\n,,0,'
          + new Date().toISOString()
          + ',0.28\n'
        )
      })
    })
    await new Promise(resolve => upstream.listen(0, '127.0.0.1', resolve))
    const admin = await browser.newContext({
      viewport: {
        width: 1440,
        height: 1000
      }
    })
    const request = (context, path, method = 'GET', data) =>
      context.request.fetch(baseUrl + '/api/' + path, {
        method,
        ...(data === undefined ? {} : { data })
      })
    const api = async (context, path, method = 'GET', data) => {
      const response = await request(context, path, method, data)
      assert.ok(response.ok(), path + ': ' + (await response.text()))
      const text = await response.text()

      return text ? JSON.parse(text).data : undefined
    }

    const cleanup = []
    const password = 'role-browser-test-password'
    const errors = []

    try {
      const config = await api(admin, 'auth/config')
      await api(admin, 'auth/' + (config.setupRequired ? 'setup' : 'sign-in'), 'POST', {
        email: 'notifications@example.test',
        password: 'notification-test-password',
        ...(config.setupRequired ? { name: 'Role administrator' } : {})
      })
      const administrator = await api(admin, 'auth/me')
      const source = await api(admin, 'data-sources', 'POST', {
        name: 'Role test source ' + randomUUID(),
        url: 'http://127.0.0.1:' + upstream.address().port,
        queryLanguage: 'flux',
        organization: 'metrics',
        database: 'test',
        secret: 'synthetic-token'
      })
      cleanup.push(['data-sources/' + source.id])
      const dashboard = await api(admin, 'dashboards', 'POST', {
        ...structuredClone(state.dashboard),
        name: 'Shared dashboard ' + randomUUID(),
        panels: state.dashboard.panels.map(panel => ({
          ...panel,
          dataSourceId: source.id
        })),
        refresh: 0
      })
      cleanup.push(['dashboards/' + dashboard.id])
      const rule = await api(admin, 'alert-rules', 'POST', {
        ...state.alert,
        name: 'Shared alert ' + randomUUID(),
        dataSourceId: source.id,
        enabled: false,
        delivery: { method: 'in-app' }
      })
      cleanup.push(['alert-rules/' + rule.id])
      const addEvent = async (name) => {
        const id = randomUUID()
        await pool.query(
          'INSERT INTO observe.alert_notifications(id,alert_rule_id,occurred_at,payload) VALUES($1,$2,now(),$3)',
          [
            id,
            rule.id,
            {
              alertRuleId: rule.id,
              alertName: name,
              sourceName: source.name,
              state: 'firing',
              value: 90,
              threshold: 80,
              operator: 'gt',
              occurredAt: new Date().toISOString()
            }
          ]
        )

        return id
      }

      const eventName = 'Shared event ' + randomUUID()
      const eventId = await addEvent(eventName)
      const accounts = []

      for (const role of ['editor', 'viewer']) {
        const user = await api(admin, 'users', 'POST', {
          name: 'Role ' + role,
          email: role + '-' + randomUUID() + '@example.test',
          password,
          role,
          enabled: true
        })
        cleanup.push(['users/' + user.id])
        const context = await browser.newContext({
          viewport: {
            width: 1440,
            height: 1000
          }
        })
        await api(context, 'auth/sign-in', 'POST', {
          email: user.email,
          password
        })
        accounts.push({
          user,
          context
        })
      }

      for (const { context, user } of [
        {
          context: admin,
          user: administrator
        },
        ...accounts
      ]) {
        const session = await api(context, 'auth/me')
        assert.equal(session.role, user.role)
        assert.equal('permissions' in session, false)
        assert.ok((await api(context, 'dashboards')).items.some(item => item.id === dashboard.id))
        assert.ok((await api(context, 'alert-rules')).items.some(item => item.id === rule.id))
        assert.equal((await api(context, 'dashboards/' + dashboard.id)).id, dashboard.id)
        assert.equal('createdBy' in (await api(context, 'dashboards/' + dashboard.id)), false)
        assert.ok((await api(context, 'notifications')).items.some(item => item.id === eventId))
        assert.ok(
          (await api(context, 'notifications?history=true')).items.some(item => item.id === eventId)
        )
        assert.ok(
          (
            await api(context, 'queries', 'POST', {
              dataSourceId: source.id,
              query: 'value',
              range: '1h'
            })
          ).rows.length
        )
        assert.equal((await request(context, 'users/' + user.id + '/permissions')).status(), 403)
        assert.equal(
          (await request(context, 'users/' + user.id + '/permissions', 'PUT', {})).status(),
          403
        )
      }

      const editor = accounts[0]
      const viewer = accounts[1]

      for (const [path, method, data] of [
        ['dashboards', 'POST', dashboard],
        ['dashboards/' + dashboard.id, 'PUT', dashboard],
        ['dashboards/' + dashboard.id, 'DELETE'],
        ['alert-rules', 'POST', rule],
        ['alert-rules/' + rule.id, 'PUT', rule],
        ['alert-rules/' + rule.id, 'DELETE'],
        ['alert-rules/preview', 'POST', rule],
        ['alert-rules/' + rule.id + '/evaluate', 'POST', {}]
      ]) {
        assert.equal(
          (await request(viewer.context, path, method, data)).status(),
          403,
          path + ' ' + method
        )
      }

      for (const [path, method, data] of [
        ['users', 'GET'],
        ['users', 'POST', {}],
        ['data-sources', 'POST', {}],
        ['alert-hooks', 'GET'],
        ['dashboard-folders', 'POST', { name: 'Restricted' }]
      ]) {
        assert.equal((await request(editor.context, path, method, data)).status(), 403, path)
      }

      const renamed = await api(editor.context, 'dashboards/' + dashboard.id, 'PUT', {
        ...dashboard,
        name: dashboard.name + ' edited'
      })
      assert.equal(renamed.revision, dashboard.revision + 1)
      assert.equal((await api(viewer.context, 'dashboards/' + dashboard.id)).name, renamed.name)
      assert.ok(
        (await api(viewer.context, 'dashboards/' + dashboard.id + '/versions')).items.length
      )
      await api(editor.context, 'alert-rules/' + rule.id, 'PUT', {
        ...rule,
        summary: 'Edited without ownership restrictions'
      })
      assert.equal(
        (await api(viewer.context, 'alert-rules')).items.find(item => item.id === rule.id).summary,
        'Edited without ownership restrictions'
      )
      await api(editor.context, 'alert-rules/preview', 'POST', rule)
      const removable = await api(admin, 'dashboards', 'POST', {
        ...dashboard,
        name: 'Admin-created removable dashboard',
        panels: []
      })
      await api(editor.context, 'dashboards/' + removable.id, 'DELETE')
      const removableRule = await api(admin, 'alert-rules', 'POST', {
        ...rule,
        name: 'Admin-created removable alert'
      })
      await api(editor.context, 'alert-rules/' + removableRule.id, 'DELETE')

      for (const { context, user } of accounts) {
        const page = await context.newPage()
        page.on('pageerror', error => errors.push(error.message))
        await page.goto(baseUrl + '/dashboards')
        await page.getByText(renamed.name, { exact: true }).first().waitFor()
        assert.ok(
          await page
            .getByRole('link', {
              name: 'Alerts',
              exact: true
            })
            .count()
        )
        assert.equal(
          await page
            .getByRole('link', {
              name: 'Users',
              exact: true
            })
            .count(),
          0
        )
        await page.goto(baseUrl + '/dashboards/' + dashboard.id)
        await page
          .getByRole('heading', {
            name: renamed.name,
            exact: true
          })
          .waitFor()
        assert.equal(
          await page
            .getByRole('button', {
              name: 'Edit dashboard',
              exact: true
            })
            .count(),
          user.role === 'editor' ? 1 : 0
        )
        await page
          .getByRole('button', {
            name: 'Notifications',
            exact: true
          })
          .click()
        await page
          .getByRole('region', { name: 'Alert notifications' })
          .getByText(eventName, { exact: true })
          .waitFor()
        await page.keyboard.press('Escape')
        await page.setViewportSize({
          width: 390,
          height: 844
        })
        await page.goto(baseUrl + '/alerts')
        await page.getByText(rule.name, { exact: true }).first().waitFor()
        assert.equal(
          await page
            .getByRole('button', {
              name: 'New alert rule',
              exact: true
            })
            .count(),
          user.role === 'editor' ? 1 : 0
        )
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))

        if (user.role === 'viewer') {
          const futureName = 'Realtime shared event ' + randomUUID()
          await addEvent(futureName)
          await page
            .getByText('Firing · ' + futureName, { exact: true })
            .waitFor({ timeout: 10000 })
        }
      }

      const adminPage = await admin.newPage()
      adminPage.on('pageerror', error => errors.push(error.message))
      await adminPage.goto(baseUrl + '/users')
      const row = adminPage.getByRole('row').filter({ hasText: viewer.user.email })
      await row
        .getByRole('button', {
          name: 'User actions',
          exact: true
        })
        .click()
      assert.equal(
        await adminPage
          .getByRole('menuitem', {
            name: 'Permissions',
            exact: true
          })
          .count(),
        0
      )
      await adminPage
        .getByRole('menuitem', {
          name: 'Edit',
          exact: true
        })
        .click()
      const dialog = adminPage.getByRole('dialog', {
        name: 'Edit user',
        exact: true
      })
      await dialog
        .getByRole('combobox', {
          name: /^Role/
        })
        .click()

      for (const label of ['Admin', 'Editor', 'Viewer']) {
        assert.ok(
          await adminPage
            .getByRole('option', {
              name: label,
              exact: true
            })
            .count()
        )
      }

      await adminPage.keyboard.press('Escape')
      await dialog
        .getByRole('button', {
          name: 'Cancel',
          exact: true
        })
        .click()
      await api(admin, 'users/' + editor.user.id, 'PUT', {
        name: editor.user.name,
        email: editor.user.email,
        role: 'viewer',
        enabled: true
      })
      assert.equal((await request(editor.context, 'dashboards')).status(), 401)
      await editor.context.close()
      const changed = await browser.newContext()
      await api(changed, 'auth/sign-in', 'POST', {
        email: editor.user.email,
        password
      })
      assert.ok((await api(changed, 'dashboards')).items.some(item => item.id === dashboard.id))
      assert.equal(
        (await request(changed, 'dashboards/' + dashboard.id, 'PUT', renamed)).status(),
        403
      )
      assert.equal(
        (
          await request(admin, 'users/' + administrator.id, 'PUT', {
            name: administrator.name,
            email: administrator.email,
            role: 'viewer',
            enabled: true
          })
        ).status(),
        409
      )
      const anonymous = await browser.newContext()

      for (const path of ['dashboards', 'alert-rules', 'notifications']) {
        assert.equal((await request(anonymous, path)).status(), 401)
      }

      assert.deepEqual(errors, [])
    } finally {
      for (const [path] of cleanup.reverse()) {
        await request(admin, path, 'DELETE').catch(() => {})
      }

      await browser.close()
      await pool.end()
      await new Promise(resolve => upstream.close(resolve))
    }
  }
)
