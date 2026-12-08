import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { chromium } from 'playwright-core'
import { baseUrl, launchOptions } from './environment.mjs'
import { fulfillApi } from './support/api-fixture.mjs'
import { state } from './fixtures.mjs'

test(
  'realtime alert events refresh the current server-paged list before its polling interval',
  { timeout: 30000 },
  async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      let event
      let pageRequests = 0
      let delivered = false
      const context = await browser.newContext()
      await context.route('**/api/**', async (route) => {
        const url = new URL(route.request().url())
        const path = url.pathname.slice('/api/'.length)

        if (path === 'auth/time-zone') {
          return fulfillApi(route, { json: { timeZone: 'UTC' } })
        }

        if (path === 'auth/session') {
          return fulfillApi(route, {
            json: {
              user: {
                id: randomUUID(),
                role: 'viewer',
                enabled: true,
                name: 'Analyst',
                realtimeAlertToasts: false
              },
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

        if (path === 'alert-rules') {
          pageRequests++

          return fulfillApi(route, {
            json: [
              {
                ...state.alert,
                name: 'Bridge strain',
                evaluation: {
                  time: new Date().toISOString(),
                  value: event ? 90 : 20,
                  state: event ? 'firing' : 'normal'
                }
              }
            ]
          })
        }

        if (path.startsWith('notifications')) {
          const update = {
            items: event ? [event] : [],
            cursor: event ? '1' : '0',
            events: url.searchParams.has('after') && event && !delivered ? [event] : []
          }
          delivered ||= update.events.length > 0

          return fulfillApi(
            route,
            path.endsWith('/stream')
              ? {
                  contentType: 'text/event-stream',
                  body: 'event: notifications\ndata: ' + JSON.stringify(update) + '\n\n'
                }
              : { json: update }
          )
        }

        return fulfillApi(route, { json: path === 'data-sources/options' ? [state.source] : [] })
      })
      const page = await context.newPage()
      const issues = []
      page.on('pageerror', error => issues.push(error.message))
      await page.goto(baseUrl + '/alerts')
      await page
        .getByRole('row')
        .filter({ hasText: 'Bridge strain' })
        .getByText('Normal', { exact: true })
        .waitFor()
      const initial = pageRequests
      event = {
        id: randomUUID(),
        sequence: '1',
        alertRuleId: state.alert.id,
        alertName: 'Bridge strain',
        sourceName: 'Metrics',
        state: 'firing',
        value: 90,
        threshold: 80,
        operator: 'gt',
        occurredAt: new Date().toISOString()
      }
      await page
        .getByRole('row')
        .filter({ hasText: 'Bridge strain' })
        .getByText('Firing', { exact: true })
        .waitFor({ timeout: 10000 })
      assert.ok(pageRequests > initial)
      assert.deepEqual(issues, [])
    } finally {
      await browser.close()
    }
  }
)
