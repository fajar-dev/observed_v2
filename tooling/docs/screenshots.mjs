import { mockMapTiles } from '../../tests/browser/support/map-tiles.mjs'
import { fulfillApi } from '../../tests/browser/support/api-fixture.mjs'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { baseUrl, launchOptions } from '../../tests/browser/environment.mjs'
import { state } from '../../tests/browser/fixtures.mjs'

// All application API responses are synthetic. No credentials or real delivery are used.
assert.ok(
  ['localhost', '127.0.0.1', '[::1]'].includes(new URL(baseUrl).hostname),
  'Use a local QA server for documentation screenshots'
)
const output = fileURLToPath(new URL('../../docs/assets/screenshots/', import.meta.url))
const user = {
  id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  name: 'Jordan Lee',
  email: 'jordan@example.test',
  role: 'admin',
  enabled: true,
  hasPassword: true,
  mfaEnabled: false,
  realtimeAlertToasts: false,
  createdAt: '2026-01-10T08:00:00Z',
  lastSignInAt: '2026-01-10T09:00:00Z'
}
const source = {
  ...state.source,
  name: 'SHMS sensor data'
}
const panel = {
  ...state.dashboard.panels[0],
  title: 'Displacement trend',
  span: 8,
  height: 6,
  query:
    'from(bucket: v.defaultBucket)\n  |> range(start: v.timeRangeStart, stop: v.timeRangeStop)\n  |> filter(fn: (r) => r._measurement == "structural_sensors" and r._field == "displacement_mm")',
  options: {
    ...state.dashboard.panels[0].options,
    unit: 'suffix:mm',
    decimals: 1
  }
}
const dashboard = {
  ...state.dashboard,
  name: 'Structure A monitoring',
  description: 'Displacement readings and sensor monitoring',
  folder: 'Structure A',
  panels: [
    panel,
    {
      ...panel,
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      title: 'Latest displacement',
      type: 'stat',
      span: 4,
      options: {
        ...panel.options,
        legend: false
      }
    }
  ]
}
const alert = {
  ...state.alert,
  name: 'Displacement above configured limit',
  query:
    'from(bucket: v.defaultBucket)\n  |> range(start: v.timeRangeStart, stop: v.timeRangeStop)\n  |> filter(fn: (r) => r._measurement == "structural_sensors" and r._field == "displacement_mm")',
  threshold: 2.5,
  summary: 'Review displacement readings and timestamps for Structure A.',
  severity: 'warning',
  pendingFor: 300,
  reducer: 'last',
  field: '_value',
  evaluation: {
    state: 'normal',
    value: 1.8,
    time: new Date().toISOString()
  }
}
const event = {
  id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  sequence: '1',
  alertRuleId: alert.id,
  alertName: alert.name,
  sourceName: source.name,
  state: 'recovered',
  value: 1.8,
  threshold: 2.5,
  operator: 'gt',
  summary: alert.summary,
  occurredAt: new Date().toISOString()
}
const notifications = {
  items: [event],
  events: [],
  cursor: '1'
}
const readings = Array.from({ length: 30 }, (_, index) => ({
  _time: new Date(Date.now() - (29 - index) * 120000).toISOString(),
  _value: 1.5 + Math.sin(index / 3) * 0.2 + index / 400,
  _field: 'displacement_mm',
  instance: 'Sensor-01'
}))
const query = {
  columns: ['_time', '_value', '_field', 'instance'],
  rows: readings,
  duration: 12,
  truncated: false
}
const records = {
  'auth/time-zone': { timeZone: 'UTC' },
  'auth/session': {
    user,
    canRefresh: false
  },
  'auth/config': {
    company: 'Example Structural Monitoring',
    setupRequired: false,
    providers: [
      {
        id: 'google',
        name: 'Google',
        kind: 'google'
      },
      {
        id: 'microsoft',
        name: 'Microsoft',
        kind: 'microsoft'
      }
    ]
  },
  'auth/me': user,
  'auth/mfa': {
    enabled: false,
    hasPassword: true,
    recoveryCodesRemaining: 0
  },
  'auth/providers': ['google'],
  'auth/sessions': [
    {
      id: 'demo-session',
      current: true,
      createdAt: user.createdAt,
      userAgent: 'Example browser'
    }
  ],
  'activity-logs': {
    items: [
      ['dashboard', 'update', 'PUT', '/api/dashboards/:id', 200],
      ['alert', 'create', 'POST', '/api/alert-rules', 200],
      ['source', 'update', 'PUT', '/api/data-sources/:id', 200],
      ['dashboard', 'delete', 'DELETE', '/api/dashboards/:id', 200],
      ['authentication', 'signIn', 'POST', '/api/auth/sign-in', 401],
      ['account', 'update', 'PUT', '/api/auth/profile', 200]
    ].map(([area, action, method, route, status], index) => ({
      id: `eeeeeeee-eeee-4eee-8eee-${String(index + 1).padStart(12, '0')}`,
      occurredAt: new Date(Date.now() - index * 60000).toISOString(),
      actor:
        status === 401
          ? null
          : {
              id: user.id,
              name: user.name,
              email: user.email,
              role: user.role
            },
      area,
      action,
      changes:
        action === 'signIn'
          ? []
          : [
              {
                field: 'name',
                before: 'Structure monitoring',
                after: 'Structure A monitoring',
                redacted: false
              }
            ],
      method,
      route,
      status,
      outcome: status >= 400 ? 'failure' : 'success',
      resourceId: area === 'dashboard' ? dashboard.id : null
    })),
    pagination: {
      page: 1,
      limit: 10,
      total: 6,
      totalPages: 1
    }
  },
  'overview': {
    dashboards: 1,
    activeRules: 1,
    firingRules: 0,
    alertHooks: 1,
    dataSources: 1,
    recent: [
      {
        id: dashboard.id,
        name: dashboard.name,
        description: dashboard.description,
        folder: dashboard.folder,
        updatedAt: dashboard.updatedAt,
        revision: 1
      }
    ]
  },
  'data-sources': [source],
  'alert-hooks': [state.first],
  'alert-hooks/options': [
    {
      id: state.first.id,
      type: 'email',
      recipientCount: 1,
      name: 'Structure A'
    }
  ],
  'dashboard-folders': [],
  'dashboards': [dashboard],
  ['dashboards/' + dashboard.id]: dashboard,
  ['dashboards/' + dashboard.id + '/versions']: [],
  'alert-rules': [alert],
  'users': [
    user,
    {
      ...user,
      id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
      name: 'Casey Morgan',
      email: 'casey@example.test',
      role: 'viewer',
      mfaEnabled: true
    }
  ],
  'notifications': notifications,
  'notifications/history': {
    items: [event],
    nextBefore: null
  },
  'variables/resolve': {
    variables: [],
    values: {},
    selections: {},
    errors: {}
  },
  'queries': query,
  'alert-rules/preview': {
    ...alert.evaluation,
    queryResult: query
  }
}

await mkdir(output, { recursive: true })
const browser = await chromium.launch(launchOptions)
const issues = []

try {
  const context = await browser.newContext({
    viewport: {
      width: 1440,
      height: 960
    },
    colorScheme: 'light'
  })
  await context.addInitScript(() => localStorage.setItem('nuxt-color-mode', 'light'))
  await context.route('**/api/**', (route) => {
    const path = new URL(route.request().url()).pathname
      .replace('/api/', '')
      .replace(/^(data-sources|dashboard-folders)\/options$/, '$1')

    if (path.startsWith('_nuxt_icon/')) {
      return route.fallback()
    }

    if (path === 'notifications/stream') {
      return fulfillApi(route, {
        contentType: 'text/event-stream',
        body: 'event: notifications\ndata: ' + JSON.stringify(notifications) + '\n\n'
      })
    }

    if (path.startsWith('data-sources/') && path.endsWith('/schema')) {
      return fulfillApi(route, {
        json: {
          measurements: ['structural_sensors'],
          fields: ['displacement_mm'],
          tags: ['instance']
        }
      })
    }

    if (path === 'queries' && route.request().postDataJSON().query.includes('schema.')) {
      return fulfillApi(route, {
        json: {
          columns: ['_value'],
          rows: [{ _value: 'structural_sensors' }],
          duration: 1,
          truncated: false
        }
      })
    }

    if (!(path in records)) {
      issues.push('Unexpected application API: ' + path)

      return fulfillApi(route, {
        status: 404,
        json: { statusMessage: 'Screenshot fixture not configured' }
      })
    }

    return fulfillApi(route, { json: records[path] })
  })
  await mockMapTiles(context)
  const page = await context.newPage()
  page.on('pageerror', error => issues.push(error.message))

  async function capture(name) {
    if (process.argv.length > 2 && !process.argv.slice(2).includes(name)) {
      return
    }

    await page.waitForLoadState('networkidle')
    await page.evaluate(() => document.fonts.ready)

    await page.getByRole('dialog').evaluateAll((dialogs) => {
      for (const dialog of dialogs) {
        for (const element of [dialog, ...dialog.querySelectorAll('*')]) {
          if (element.scrollTop) {
            element.scrollTop = 0
          }
        }
      }
    })
    await page.evaluate(() => window.scrollTo(0, 0))

    await page.screenshot({
      path: output + name + '.png',
      animations: 'disabled'
    })
  }

  const signedInSession = records['auth/session']
  records['auth/session'] = {
    user: null,
    canRefresh: false
  }
  await page.goto(baseUrl + '/sign-in')
  await page
    .getByRole('button', {
      name: 'Sign in',
      exact: true
    })
    .waitFor()
  await capture('sign-in')
  records['auth/session'] = signedInSession

  for (const [path, heading, name] of [
    ['/', 'Welcome back, Jordan', 'overview'],
    ['/dashboards', 'Dashboards', 'dashboard-library'],
    ['/alerts', 'Alerts', 'alerts'],
    ['/settings', 'Settings', 'settings'],
    ['/users', 'Users', 'users'],
    ['/profile', 'Profile', 'profile'],
    ['/settings?section=activity-log', 'Settings', 'activity-log']
  ]) {
    await page.goto(baseUrl + path)
    await page
      .getByRole('heading', {
        name: heading,
        exact: true
      })
      .first()
      .waitFor()
    await capture(name)

    if (name === 'overview') {
      const overview = records.overview
      records.overview = {
        ...overview,
        dashboards: 0,
        recent: []
      }
      await page.reload()
      await page
        .getByRole('heading', {
          name: 'Create your first monitoring dashboard',
          exact: true
        })
        .waitFor()
      await capture('overview-setup')
      records.overview = overview
    }
  }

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
  await page
    .getByRole('dialog', {
      name: 'Activity details',
      exact: true
    })
    .waitFor()
  await capture('activity-details')
  await page.goto(baseUrl + '/settings?section=alert-hooks')
  await page.getByText(state.first.name, { exact: true }).waitFor()
  await capture('alert-hooks')
  await page
    .getByRole('button', {
      name: 'Add alert hook',
      exact: true
    })
    .click()
  const hookDialog = page.getByRole('dialog', {
    name: 'Add alert hook',
    exact: true
  })
  await hookDialog.getByRole('textbox', { name: /^Name/ }).fill('Monitoring Telegram')
  await hookDialog.getByRole('combobox', { name: /^Delivery type/ }).click()
  await page
    .getByRole('option', {
      name: 'Telegram',
      exact: true
    })
    .click()
  const chats = hookDialog.getByRole('textbox', { name: /^Chat IDs/ })

  for (const destination of ['-1001234567890', '@example_channel']) {
    await chats.fill(destination)
    await chats.press('Enter')
  }

  await capture('telegram-hook')
  await hookDialog
    .getByRole('button', {
      name: 'Cancel',
      exact: true
    })
    .click()
  await page.goto(baseUrl + '/dashboards?import=1')
  await page
    .getByRole('dialog', {
      name: 'Import dashboard',
      exact: true
    })
    .waitFor()
  await capture('json-import')
  const importer = page.getByRole('dialog', {
    name: 'Import dashboard',
    exact: true
  })
  await importer
    .getByRole('tab', {
      name: 'Paste',
      exact: true
    })
    .click()
  await importer
    .getByRole('textbox', {
      name: 'Dashboard JSON',
      exact: true
    })
    .fill(JSON.stringify(dashboard, null, 2))
  await capture('json-import-paste')
  await importer
    .getByRole('button', {
      name: 'Close',
      exact: true
    })
    .click()

  await page.goto(baseUrl + '/dashboards/' + dashboard.id)
  await page
    .getByRole('heading', {
      name: dashboard.name,
      exact: true
    })
    .waitFor()
  await page.getByText(panel.title, { exact: true }).waitFor()
  await page
    .getByRole('button', {
      name: 'Panel actions',
      exact: true
    })
    .first()
    .hover()
  await capture('dashboard')
  await page
    .getByRole('button', {
      name: 'Panel actions',
      exact: true
    })
    .first()
    .click()
  await page
    .getByRole('menuitem', {
      name: 'Query inspector',
      exact: true
    })
    .click()
  const inspector = page.getByRole('dialog', {
    name: 'Query inspector',
    exact: true
  })
  await inspector
    .getByRole('tab', {
      name: 'Data',
      exact: true
    })
    .click()
  await capture('query-inspector')
  await inspector
    .getByRole('button', {
      name: 'Close',
      exact: true
    })
    .first()
    .click()

  await page
    .getByRole('button', {
      name: 'Time range',
      exact: true
    })
    .click()
  await page
    .getByRole('button', {
      name: 'Choose from date and time',
      exact: true
    })
    .click()
  await capture('time-range-picker')
  await page
    .getByRole('button', {
      name: 'Done',
      exact: true
    })
    .click()
  await page
    .getByRole('button', {
      name: 'Done',
      exact: true
    })
    .waitFor({ state: 'hidden' })
  await page
    .getByRole('button', {
      name: 'Time range',
      exact: true
    })
    .click()
  await page
    .getByRole('button', {
      name: 'Apply time range',
      exact: true
    })
    .waitFor({ state: 'hidden' })
  await page
    .getByRole('button', {
      name: 'Panel actions',
      exact: true
    })
    .first()
    .click()
  await page
    .getByRole('menuitem', {
      name: 'Edit',
      exact: true
    })
    .click()
  await page
    .getByRole('dialog', {
      name: 'Edit panel',
      exact: true
    })
    .waitFor()
  await capture('panel-editor')
  await page
    .getByRole('region', {
      name: 'Browse styles',
      exact: true
    })
    .waitFor()
  await capture('panel-styles')
  const panelEditor = page.getByRole('dialog', {
    name: 'Edit panel',
    exact: true
  })
  await panelEditor
    .getByRole('combobox', {
      name: 'Select visualization',
      exact: true
    })
    .click()
  await page
    .getByRole('option', {
      name: 'Sensor map',
      exact: true
    })
    .click()
  await panelEditor
    .getByRole('combobox', {
      name: 'Map background',
      exact: true
    })
    .click()
  await page
    .getByRole('option', {
      name: 'Image or plan',
      exact: true
    })
    .click()
  await panelEditor
    .getByRole('textbox', {
      name: 'Image URL',
      exact: true
    })
    .fill(new URL('/images/dashboards/tmj-sensor-plan.svg', baseUrl).href)
  await panelEditor
    .getByRole('button', {
      name: 'Add sensor marker',
      exact: true
    })
    .click()
  const plan = panelEditor.getByAltText('Structure sensor plan')
  await plan.waitFor()
  await plan.click()
  await capture('sensor-map-editor')

  await page
    .getByRole('button', {
      name: 'Discard',
      exact: true
    })
    .click()

  await page
    .getByRole('button', {
      name: 'Dashboard actions',
      exact: true
    })
    .click()
  await page
    .getByRole('menuitem', {
      name: 'Dashboard settings',
      exact: true
    })
    .click()
  const settings = page.getByRole('dialog', {
    name: 'Dashboard settings',
    exact: true
  })
  await settings.waitFor()
  await capture('dashboard-settings')
  await settings
    .getByRole('tab', {
      name: 'Appearance',
      exact: true
    })
    .click()
  await settings
    .getByRole('button', {
      name: 'Paper',
      exact: true
    })
    .waitFor()
  await capture('dashboard-appearance')
  await settings
    .getByRole('tab', {
      name: 'Variables',
      exact: true
    })
    .click()
  await settings
    .getByRole('button', {
      name: 'Add variable',
      exact: true
    })
    .click()
  await settings
    .getByRole('textbox', {
      name: 'Name',
      exact: true
    })
    .fill('sensor')
  await settings
    .getByRole('textbox', {
      name: 'Display label',
      exact: true
    })
    .fill('Sensor')
  const values = settings.getByRole('textbox', { name: /^Values/ })
  await values.fill('Sensor-01, Sensor-02, Sensor-03')
  await values.press('Tab')
  await capture('dashboard-variables')

  await settings
    .getByRole('button', {
      name: 'Close',
      exact: true
    })
    .first()
    .click()

  await page.goto(baseUrl + '/dashboards/' + dashboard.id + '?kiosk=1')
  await page
    .getByRole('button', {
      name: 'Exit kiosk',
      exact: true
    })
    .waitFor()
  await capture('dashboard-kiosk')

  await page.goto(baseUrl + '/alerts')
  await page
    .getByRole('button', {
      name: 'New alert rule',
      exact: true
    })
    .click()
  await page
    .getByRole('dialog', {
      name: 'New alert rule',
      exact: true
    })
    .waitFor()
  const editor = page.getByRole('dialog', {
    name: 'New alert rule',
    exact: true
  })
  await editor.getByLabel('Rule name', { exact: true }).fill(alert.name)
  await editor.getByLabel('Summary', { exact: true }).fill(alert.summary)
  await editor
    .getByRole('tab', {
      name: 'Code',
      exact: true
    })
    .click()
  await editor
    .getByRole('textbox', {
      name: 'Query',
      exact: true
    })
    .fill(panel.query)
  await editor.getByLabel('Threshold', { exact: true }).fill('35')
  await editor.getByLabel('Pending period (seconds)', { exact: true }).fill('300')
  await editor
    .getByRole('button', {
      name: 'Preview condition',
      exact: true
    })
    .click()
  await editor.getByText('normal · 1.8', { exact: true }).waitFor()
  await editor
    .getByRole('button', {
      name: 'Query',
      exact: true
    })
    .click()
  await capture('alert-editor')
  await page
    .getByRole('button', {
      name: 'Cancel',
      exact: true
    })
    .click()
  await page
    .getByRole('button', {
      name: 'Notifications',
      exact: true
    })
    .click()
  await page
    .getByRole('region', { name: 'Alert notifications' })
    .getByText(alert.name, { exact: true })
    .waitFor()
  await capture('notifications')

  await page.keyboard.press('Escape')
  await page.setViewportSize({
    width: 390,
    height: 844
  })
  await page.goto(baseUrl + '/dashboards/' + dashboard.id)
  await page
    .getByRole('heading', {
      name: dashboard.name,
      exact: true
    })
    .waitFor()
  await capture('dashboard-mobile')
  assert.deepEqual(issues, [])
  await context.close()
  console.log('Captured documentation screenshots from synthetic data in ' + output)
} finally {
  await browser.close()
}
