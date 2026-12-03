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
  name: 'InfluxDB metrics'
}
const panel = {
  ...state.dashboard.panels[0],
  title: 'Response time trend',
  span: 8,
  height: 6,
  query:
    'from(bucket: v.defaultBucket)\n  |> range(start: v.timeRangeStart, stop: v.timeRangeStop)\n  |> filter(fn: (r) => r._measurement == "request_metrics" and r._field == "value")',
  options: {
    ...state.dashboard.panels[0].options,
    unit: 'milliseconds',
    decimals: 1
  }
}
const dashboard = {
  ...state.dashboard,
  name: 'Application performance',
  description: 'Request trends and service availability',
  folder: 'Operations',
  panels: [
    panel,
    {
      ...panel,
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      title: 'Latest response time',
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
  name: 'Response time above limit',
  query:
    'from(bucket: v.defaultBucket)\n  |> range(start: v.timeRangeStart, stop: v.timeRangeStop)\n  |> filter(fn: (r) => r._measurement == "request_metrics" and r._field == "value")',
  threshold: 35,
  summary: 'Review application response times and request processing.',
  severity: 'warning',
  pendingFor: 300,
  reducer: 'last',
  field: 'value',
  evaluation: {
    state: 'normal',
    value: 24.8,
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
  value: 24.8,
  threshold: 35,
  operator: 'gt',
  summary: alert.summary,
  occurredAt: new Date().toISOString(),
  readAt: null
}
const notifications = {
  items: [event],
  events: [],
  unread: 1,
  cursor: '1'
}
const readings = Array.from({ length: 30 }, (_, index) => ({
  _time: new Date(Date.now() - (29 - index) * 120000).toISOString(),
  value: 24 + Math.sin(index / 3) * 2 + index / 40,
  instance: 'Instance A'
}))
const query = {
  columns: ['_time', 'value', 'instance'],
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
    setupRequired: false,
    providers: []
  },
  'auth/me': user,
  'auth/mfa': {
    enabled: false,
    hasPassword: true,
    recoveryCodesRemaining: 0
  },
  'auth/providers': [],
  'auth/sessions': [
    {
      id: 'demo-session',
      current: true,
      createdAt: user.createdAt,
      expiresAt: '2027-01-10T08:00:00Z',
      userAgent: 'Example browser'
    }
  ],
  'data-sources': [source],
  'smtp-accounts': [state.first],
  'smtp-accounts/options': [
    {
      id: state.first.id,
      name: 'Operations'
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
  'users/dddddddd-dddd-4ddd-8ddd-dddddddddddd/permissions': {
    dashboards: {
      scope: 'selected',
      access: 'view',
      grants: [
        {
          id: dashboard.id,
          access: 'view'
        }
      ]
    },
    alerts: {
      scope: 'selected',
      access: 'view',
      grants: [
        {
          id: alert.id,
          access: 'view'
        }
      ]
    }
  },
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
  await context.route('**/api/observe/**', (route) => {
    const path = new URL(route.request().url()).pathname.replace('/api/observe/', '')

    if (path === 'notifications/stream') {
      return route.fulfill({
        contentType: 'text/event-stream',
        body: 'event: notifications\ndata: ' + JSON.stringify(notifications) + '\n\n'
      })
    }

    if (path.startsWith('data-sources/') && path.endsWith('/schema')) {
      return route.fulfill({
        json: {
          measurements: ['request_metrics'],
          fields: ['value'],
          tags: ['instance']
        }
      })
    }

    if (path === 'queries' && route.request().postDataJSON().query.includes('schema.')) {
      return route.fulfill({
        json: {
          columns: ['_value'],
          rows: [{ _value: 'request_metrics' }],
          duration: 1,
          truncated: false
        }
      })
    }

    if (!(path in records)) {
      issues.push('Unexpected application API: ' + path)

      return route.fulfill({
        status: 404,
        json: { statusMessage: 'Screenshot fixture not configured' }
      })
    }

    return route.fulfill({ json: records[path] })
  })
  const page = await context.newPage()
  page.on('pageerror', error => issues.push(error.message))

  async function capture(name) {
    await page.waitForLoadState('networkidle')
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({
      path: output + name + '.png',
      animations: 'disabled'
    })
  }

  for (const [path, heading, name] of [
    ['/', 'Welcome back, Jordan', 'overview'],
    ['/dashboards', 'Dashboards', 'dashboard-library'],
    ['/alerts', 'Alerts', 'alerts'],
    ['/configuration', 'Configuration', 'configuration'],
    ['/users', 'Users', 'users'],
    ['/profile', 'Profile', 'profile']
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
  }

  await page.goto(baseUrl + '/configuration?section=smtp-accounts')
  await page.getByText('Operations', { exact: true }).waitFor()
  await capture('smtp-accounts')
  await page.goto(baseUrl + '/users')
  await page.getByText('Casey Morgan', { exact: true }).waitFor()
  await page
    .getByRole('button', {
      name: 'User actions',
      exact: true
    })
    .last()
    .click()
  await page
    .getByRole('menuitem', {
      name: 'Permissions',
      exact: true
    })
    .click()
  await page
    .getByRole('dialog', {
      name: 'User permissions',
      exact: true
    })
    .waitFor()
  await page.getByText('Saving signs this user out.', { exact: true }).waitFor()
  await capture('permissions')
  await page.keyboard.press('Escape')
  await page.goto(baseUrl + '/dashboards?import=1')
  await page
    .getByRole('dialog', {
      name: 'Import dashboard',
      exact: true
    })
    .waitFor()
  await capture('json-import')
  await page.keyboard.press('Escape')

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
    .getByRole('button', {
      name: 'Discard',
      exact: true
    })
    .click()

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
  await editor.getByLabel('Query', { exact: true }).fill(panel.query)
  await editor.getByLabel('Threshold', { exact: true }).fill('35')
  await editor.getByLabel('Pending period (seconds)', { exact: true }).fill('300')
  await editor
    .getByRole('button', {
      name: 'Preview condition',
      exact: true
    })
    .click()
  await editor.getByText('normal · 24.8', { exact: true }).waitFor()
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
  await page.getByText('Mark as read', { exact: true }).waitFor()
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
