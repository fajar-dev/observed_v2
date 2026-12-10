import { fulfillApi } from './api-fixture.mjs'
import { randomUUID } from 'node:crypto'
import { baseUrl } from '../environment.mjs'
import { state } from '../fixtures.mjs'

export async function fixture(
  browser,
  definition,
  readings = [40, 70, 90],
  queryResult,
  configureContext
) {
  let saved = structuredClone(definition)
  let queryCount = 0
  const context = await browser.newContext({
    viewport: {
      width: 1600,
      height: 1100
    }
  })
  await configureContext?.(context)
  const issues = []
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
          user: {
            id: randomUUID(),
            name: 'Editor',
            email: 'editor@example.test',
            role: 'admin',
            enabled: true
          },
          canRefresh: false
        }
      })
    }

    if (path === 'auth/config') {
      return fulfillApi(route, {
        json: {
          company: 'Example Structural Monitoring',
          setupRequired: false,
          providers: []
        }
      })
    }

    if (path === 'data-sources') {
      return fulfillApi(route, { json: [state.source] })
    }

    if (path === 'dashboards') {
      return fulfillApi(route, { json: [saved] })
    }

    if (path === 'dashboards/' + saved.id) {
      if (route.request().method() === 'PUT') {
        saved = {
          ...saved,
          ...route.request().postDataJSON(),
          revision: saved.revision + 1
        }
      }

      return fulfillApi(route, { json: saved })
    }

    if (path === 'queries') {
      queryCount++

      if (queryResult) {
        return fulfillApi(route, { json: queryResult })
      }

      return fulfillApi(route, {
        json: {
          columns: ['_time', 'value', 'device'],
          rows: readings.map((value, index) => ({
            _time: new Date(Date.now() - (2 - index) * 60000).toISOString(),
            value,
            device: 'A'
          })),
          duration: 1,
          truncated: false
        }
      })
    }

    if (path === 'variables/resolve') {
      return fulfillApi(route, {
        json: {
          variables: [],
          values: {},
          selections: {},
          errors: {}
        }
      })
    }

    if (path === 'notifications/stream') {
      return fulfillApi(route, {
        contentType: 'text/event-stream',
        body: 'event: notifications\ndata: {"items":[],"events":[],"cursor":"0"}\n\n'
      })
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

    return fulfillApi(route, { json: [] })
  })
  const page = await context.newPage()
  page.on('pageerror', (error) => {
    issues.push(error.message)
    console.log('Browser error:', error.message)
  })
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) {
      issues.push(message.text())
    }
  })
  await page.goto(baseUrl + '/dashboards/' + saved.id)
  await page
    .getByRole('button', {
      name: 'Edit dashboard',
      exact: true
    })
    .click()

  return {
    page,
    issues,
    queryCount: () => queryCount,
    saved: () => saved
  }
}

export async function choose(page, field, choice) {
  await field.click()
  await page
    .getByRole('option', {
      name: choice,
      exact: true
    })
    .click()
  await page.getByRole('listbox').waitFor({ state: 'hidden' })
}

export async function addMapping(page, editor, type) {
  await editor
    .getByRole('button', {
      name: 'Add mapping',
      exact: true
    })
    .click()
  await choose(page, editor.getByRole('combobox', { name: /^Mapping type/ }).last(), type)
}

export async function openEditor(page, expandAdvanced = true) {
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
  const editor = page.getByRole('dialog', {
    name: 'Edit panel',
    exact: true
  })
  await editor.waitFor()

  for (const name of expandAdvanced
    ? ['Graph and axes', 'Legend and tooltip', 'Colors and thresholds', 'Value labels']
    : []) {
    const section = editor.getByRole('button', {
      name,
      exact: true
    })

    if ((await section.count()) && (await section.getAttribute('aria-expanded')) === 'false') {
      await section.click()
    }
  }

  return editor
}
