import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { chromium } from 'playwright-core'
import { baseUrl, launchOptions } from './environment.mjs'
import { state } from './fixtures.mjs'

async function fixture(browser, definition, readings = [40, 70, 90]) {
  let saved = structuredClone(definition)
  const context = await browser.newContext({
    viewport: {
      width: 1600,
      height: 1100
    }
  })
  const issues = []
  await context.route('**/api/observe/**', (route) => {
    const path = new URL(route.request().url()).pathname.replace('/api/observe/', '')

    if (path === 'auth/time-zone') {
      return route.fulfill({ json: { timeZone: 'UTC' } })
    }

    if (path === 'auth/session') {
      return route.fulfill({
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

    if (path === 'data-sources') {
      return route.fulfill({ json: [state.source] })
    }

    if (path === 'dashboards') {
      return route.fulfill({ json: [saved] })
    }

    if (path === 'dashboards/' + saved.id) {
      if (route.request().method() === 'PUT') {
        saved = {
          ...saved,
          ...route.request().postDataJSON(),
          revision: saved.revision + 1
        }
      }

      return route.fulfill({ json: saved })
    }

    if (path === 'queries') {
      return route.fulfill({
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
      return route.fulfill({
        json: {
          variables: [],
          values: {},
          selections: {},
          errors: {}
        }
      })
    }

    if (path === 'notifications/stream') {
      return route.fulfill({
        contentType: 'text/event-stream',
        body: 'event: notifications\ndata: {"items":[],"events":[],"unread":0,"cursor":"0"}\n\n'
      })
    }

    if (path === 'notifications') {
      return route.fulfill({
        json: {
          items: [],
          events: [],
          unread: 0,
          cursor: '0'
        }
      })
    }

    return route.fulfill({ json: [] })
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
    saved: () => saved
  }
}

async function choose(page, field, choice) {
  await field.click()
  await page
    .getByRole('option', {
      name: choice,
      exact: true
    })
    .click()
}

async function openEditor(page) {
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

  return editor
}

test(
  'panel editor applies threshold values, metric and table appearance, field overrides and persisted options',
  { timeout: 120000 },
  async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      const dashboard = structuredClone(state.dashboard)
      dashboard.panels[0].type = 'stat'
      dashboard.panels[0].options.color = '#00ff00'
      const view = await fixture(browser, dashboard)
      const { page } = view
      let editor = await openEditor(page)
      await editor
        .getByRole('button', {
          name: 'Add threshold',
          exact: true
        })
        .click()
      await editor
        .getByRole('spinbutton', {
          name: 'Threshold 1 value',
          exact: true
        })
        .fill('60')
      await editor
        .getByRole('button', {
          name: 'Add threshold',
          exact: true
        })
        .click()
      await editor
        .getByRole('spinbutton', {
          name: 'Threshold 2 value',
          exact: true
        })
        .fill('80')
      await choose(
        page,
        editor.getByRole('combobox', {
          name: 'Color display',
          exact: true
        }),
        'Background'
      )
      await choose(
        page,
        editor.getByRole('combobox', {
          name: 'Sparkline',
          exact: true
        }),
        'Area'
      )
      await choose(
        page,
        editor.getByRole('combobox', {
          name: 'Text mode',
          exact: true
        }),
        'Value and name'
      )
      await editor
        .getByRole('spinbutton', {
          name: 'Width',
          exact: true
        })
        .fill('10')
      await editor
        .getByRole('spinbutton', {
          name: 'Min',
          exact: true
        })
        .fill('100')
      await editor
        .getByRole('spinbutton', {
          name: 'Max',
          exact: true
        })
        .fill('50')
      await editor
        .getByRole('button', {
          name: 'Apply panel',
          exact: true
        })
        .click()
      await page.getByText('Maximum must be greater than minimum.', { exact: true }).waitFor()
      assert.equal(await editor.isVisible(), true)
      await editor
        .getByRole('spinbutton', {
          name: 'Min',
          exact: true
        })
        .fill('0')
      await editor
        .getByRole('spinbutton', {
          name: 'Max',
          exact: true
        })
        .fill('100')
      await editor
        .getByRole('button', {
          name: 'Apply panel',
          exact: true
        })
        .click()
      await editor.waitFor({ state: 'hidden' })
      await page
        .getByRole('button', {
          name: 'Save dashboard',
          exact: true
        })
        .click()
      await page
        .getByRole('button', {
          name: 'Edit dashboard',
          exact: true
        })
        .waitFor()
      let options = view.saved().panels[0].options
      assert.deepEqual(
        options.thresholds.map(item => item.value),
        [60, 80]
      )
      assert.equal(options.statColorMode, 'background')
      assert.equal(options.statGraphMode, 'area')
      assert.equal(view.saved().panels[0].span, 10)
      await page.reload()
      await page
        .getByRole('button', {
          name: 'Edit dashboard',
          exact: true
        })
        .click()
      editor = await openEditor(page)
      assert.equal(
        await editor
          .getByRole('spinbutton', {
            name: 'Threshold 1 value',
            exact: true
          })
          .inputValue(),
        '60'
      )
      await choose(
        page,
        editor.getByRole('combobox', {
          name: 'Select visualization',
          exact: true
        }),
        'Table'
      )
      await choose(
        page,
        editor.getByRole('combobox', {
          name: 'Cell display',
          exact: true
        }),
        'Colored background'
      )
      await editor
        .getByRole('tab', {
          name: 'Field settings',
          exact: true
        })
        .click()
      await choose(
        page,
        editor.getByRole('button', {
          name: 'Field to customize',
          exact: true
        }),
        'value'
      )
      await editor
        .getByRole('textbox', {
          name: 'Rename column',
          exact: true
        })
        .fill('Reading')
      await editor
        .getByRole('spinbutton', {
          name: 'Field decimals',
          exact: true
        })
        .fill('1')
      await editor
        .getByRole('spinbutton', {
          name: 'Column width',
          exact: true
        })
        .fill('180')
      await choose(
        page,
        editor.getByRole('combobox', {
          name: 'Column alignment',
          exact: true
        }),
        'right'
      )
      await editor
        .getByRole('button', {
          name: 'Move field up value',
          exact: true
        })
        .click()

      for (const width of [1600, 390]) {
        await page.setViewportSize({
          width,
          height: 1000
        })
        await page.waitForTimeout(150)
        assert.equal(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          true
        )
        await page.screenshot({
          path: `/tmp/observed-panel-options-${width}.png`,
          fullPage: true
        })
      }

      await editor
        .getByRole('button', {
          name: 'Apply panel',
          exact: true
        })
        .click()
      await editor.waitFor({ state: 'hidden' })
      await page
        .getByRole('button', {
          name: 'Save dashboard',
          exact: true
        })
        .click()
      await page
        .getByRole('button', {
          name: 'Edit dashboard',
          exact: true
        })
        .waitFor()
      options = view.saved().panels[0].options
      assert.equal(options.tableCellMode, 'color-background')
      assert.equal(options.renameFields.value, 'Reading')
      assert.equal(options.fieldOptions.value.width, 180)
      assert.equal(options.fieldOptions.value.decimals, 1)
      assert.equal(options.fieldOptions.value.align, 'right')
      assert.equal(options.fieldOrder[0], 'value')
      assert.deepEqual(view.issues, [])
    } finally {
      await browser.close()
    }
  }
)

test(
  'half-width rows render beside each other, keep desktop geometry on mobile and persist their width',
  { timeout: 90000 },
  async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      const first = randomUUID()
      const second = randomUUID()
      const dashboard = {
        ...structuredClone(state.dashboard),
        sections: [
          {
            id: first,
            title: 'First group',
            y: 0
          },
          {
            id: second,
            title: 'Second group',
            y: 9
          }
        ],
        panels: [
          {
            ...structuredClone(state.dashboard.panels[0]),
            sectionId: first,
            y: 1,
            x: 0
          },
          {
            ...structuredClone(state.dashboard.panels[0]),
            id: randomUUID(),
            title: 'Other metric',
            sectionId: second,
            y: 10,
            x: 0
          }
        ]
      }
      const view = await fixture(browser, dashboard)
      const { page } = view
      const row = id => page.locator(`[data-section-id="${id}"]`)

      for (const name of ['First group', 'Second group']) {
        await page
          .getByRole('button', {
            name: 'Row actions ' + name,
            exact: true
          })
          .click()
        await page
          .getByRole('menuitem', {
            name: 'Edit row',
            exact: true
          })
          .click()
        const dialog = page.getByRole('dialog', {
          name: 'Edit row',
          exact: true
        })
        await choose(
          page,
          dialog.getByRole('combobox', {
            name: 'Row width',
            exact: true
          }),
          'Half width'
        )
        await dialog
          .getByRole('button', {
            name: 'Save row',
            exact: true
          })
          .click()
        await dialog.waitFor({ state: 'hidden' })
      }

      await page.waitForTimeout(300)
      const left = await row(first).boundingBox()
      const right = await row(second).boundingBox()
      assert.ok(Math.abs(left.y - right.y) < 2)
      assert.ok(right.x >= left.x + left.width)
      assert.equal(
        await row(first).locator('.grid-stack').getAttribute('data-editing'),
        'true',
        'Half-width desktop grids must retain drag/resize'
      )
      await page
        .getByRole('button', {
          name: 'Save dashboard',
          exact: true
        })
        .click()
      await page
        .getByRole('button', {
          name: 'Edit dashboard',
          exact: true
        })
        .waitFor()
      assert.deepEqual(
        view.saved().sections.map(section => section.width),
        ['half', 'half']
      )
      const geometry = structuredClone(view.saved().panels)
      await page.reload()
      await page
        .getByRole('button', {
          name: 'Edit dashboard',
          exact: true
        })
        .click()
      await page.setViewportSize({
        width: 390,
        height: 844
      })
      await page.waitForTimeout(300)
      const top = await row(first).boundingBox()
      const bottom = await row(second).boundingBox()
      assert.ok(bottom.y >= top.y + top.height)
      assert.equal(await page.getByText('Unsaved', { exact: true }).count(), 0)
      assert.deepEqual(view.saved().panels, geometry)
      await page.screenshot({
        path: '/tmp/observed-row-width-mobile.png',
        fullPage: true
      })
      await page.setViewportSize({
        width: 1600,
        height: 1100
      })
      await page.waitForTimeout(300)
      await page
        .getByRole('button', {
          name: 'Collapse row First group',
          exact: true
        })
        .click()
      await row(first).locator('.panel-surface').waitFor({ state: 'hidden' })
      assert.equal(await row(second).locator('.panel-surface').isVisible(), true)
      await page
        .getByRole('button', {
          name: 'Expand row First group',
          exact: true
        })
        .click()
      await row(first).locator('.chart-plot svg').waitFor()
      await page.waitForTimeout(350)
      await page.screenshot({
        path: '/tmp/observed-row-width-desktop.png',
        fullPage: true
      })
      assert.deepEqual(view.issues, [])
    } finally {
      await browser.close()
    }
  }
)

test(
  'chart appearance controls and query names persist and discard does not change saved configuration',
  { timeout: 90000 },
  async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      const view = await fixture(browser, state.dashboard)
      const { page } = view
      const editor = await openEditor(page)
      await editor
        .getByRole('textbox', {
          name: 'Query A display name',
          exact: true
        })
        .fill('Temperature $tag_device')
      await editor
        .getByRole('button', {
          name: 'Add query',
          exact: true
        })
        .click()
      await editor
        .getByRole('button', {
          name: 'Add query',
          exact: true
        })
        .click()
      await editor
        .getByRole('textbox', {
          name: 'Query C display name',
          exact: true
        })
        .fill('Secondary reading')
      await editor
        .getByRole('button', {
          name: 'Remove query B',
          exact: true
        })
        .click()
      assert.equal(
        await editor
          .getByRole('textbox', {
            name: 'Query B display name',
            exact: true
          })
          .inputValue(),
        'Secondary reading'
      )
      await editor
        .getByRole('button', {
          name: 'Remove query B',
          exact: true
        })
        .click()
      await choose(
        page,
        editor.getByRole('combobox', {
          name: 'Select visualization',
          exact: true
        }),
        'Area chart'
      )
      await choose(
        page,
        editor.getByRole('combobox', {
          name: 'Color mode',
          exact: true
        }),
        'Palette'
      )
      await editor
        .getByRole('button', {
          name: 'Customize palette',
          exact: true
        })
        .click()
      await editor
        .getByRole('button', {
          name: 'Add palette color',
          exact: true
        })
        .click()
      await choose(
        page,
        editor.getByRole('combobox', {
          name: 'Legend placement',
          exact: true
        }),
        'right'
      )
      await editor
        .getByRole('spinbutton', {
          name: 'Legend width',
          exact: true
        })
        .fill('200')
      await choose(
        page,
        editor.getByRole('combobox', {
          name: 'Legend display',
          exact: true
        }),
        'table'
      )
      await choose(
        page,
        editor.getByRole('combobox', {
          name: 'Tooltip mode',
          exact: true
        }),
        'All series'
      )
      await choose(
        page,
        editor.getByRole('combobox', {
          name: 'Line interpolation',
          exact: true
        }),
        'Step after'
      )
      await choose(
        page,
        editor.getByRole('combobox', {
          name: 'Stacking',
          exact: true
        }),
        'Normal'
      )
      await editor
        .getByRole('spinbutton', {
          name: 'Fill opacity',
          exact: true
        })
        .fill('30')
      await editor
        .getByRole('textbox', {
          name: 'Left axis label',
          exact: true
        })
        .fill('Temperature')
      await choose(
        page,
        editor.getByRole('combobox', {
          name: 'Unit',
          exact: true
        }),
        'Custom unit'
      )
      await editor
        .getByRole('textbox', {
          name: 'Custom unit format',
          exact: true
        })
        .fill('suffix:°C')
      await editor
        .getByRole('button', {
          name: 'Apply panel',
          exact: true
        })
        .click()
      await editor.waitFor({ state: 'hidden' })
      await page
        .getByRole('button', {
          name: 'Save dashboard',
          exact: true
        })
        .click()
      await page
        .getByRole('button', {
          name: 'Edit dashboard',
          exact: true
        })
        .waitFor()
      const options = view.saved().panels[0].options
      assert.equal(options.queryAliases['0'], 'Temperature $tag_device')
      assert.equal(options.lineInterpolation, 'stepAfter')
      assert.equal(options.palette.length, 9)
      assert.equal(options.legendPlacement, 'right')
      assert.equal(options.legendWidth, 200)
      assert.equal(options.legendMode, 'table')
      assert.equal(options.tooltipMode, 'multi')
      assert.equal(options.fill, 30)
      assert.equal(options.stacking, 'normal')
      assert.equal(options.unit, 'suffix:°C')
      await page
        .getByRole('button', {
          name: 'Edit dashboard',
          exact: true
        })
        .click()
      const discarded = await openEditor(page)
      await discarded
        .getByRole('textbox', {
          name: 'Panel title',
          exact: true
        })
        .fill('Discarded title')
      await discarded
        .getByRole('button', {
          name: 'Discard',
          exact: true
        })
        .click()
      await discarded.waitFor({ state: 'hidden' })
      assert.equal(view.saved().panels[0].title, state.dashboard.panels[0].title)
      assert.equal(await page.getByText('Unsaved', { exact: true }).count(), 0)
      assert.deepEqual(view.issues, [])
    } finally {
      await browser.close()
    }
  }
)

test(
  'value mappings preview null, validate ranges and persist editor and field settings',
  { timeout: 120000 },
  async () => {
    const browser = await chromium.launch(launchOptions)

    try {
      const dashboard = structuredClone(state.dashboard)
      dashboard.panels[0].type = 'stat'
      const view = await fixture(browser, dashboard, [0, 8, null])
      const { page } = view
      const editor = await openEditor(page)
      await editor
        .getByRole('button', {
          name: 'Add mapping',
          exact: true
        })
        .click()
      await page
        .getByRole('menuitem', {
          name: 'Null',
          exact: true
        })
        .click()
      await editor
        .getByRole('textbox', {
          name: 'Mapping text 1',
          exact: true
        })
        .fill('Metric offline')
      await editor
        .getByRole('switch', {
          name: 'Custom color',
          exact: true
        })
        .click()
      const metric = editor
        .locator('.query-visualization')
        .getByText('Metric offline', { exact: true })
      await metric.waitFor()
      assert.equal(
        await metric.evaluate(element => getComputedStyle(element).color),
        'rgb(115, 191, 105)'
      )
      await editor
        .getByRole('button', {
          name: 'Add mapping',
          exact: true
        })
        .click()
      await page
        .getByRole('menuitem', {
          name: 'Range',
          exact: true
        })
        .click()
      await editor
        .getByRole('spinbutton', {
          name: 'From',
          exact: true
        })
        .fill('10')
      await editor
        .getByRole('spinbutton', {
          name: 'To',
          exact: true
        })
        .fill('1')
      await editor
        .getByRole('button', {
          name: 'Apply panel',
          exact: true
        })
        .click()
      await page
        .getByText(/upper bound must be greater/)
        .first()
        .waitFor()
      assert.equal(await editor.isVisible(), true)
      await editor
        .getByRole('spinbutton', {
          name: 'From',
          exact: true
        })
        .fill('1')
      await editor
        .getByRole('spinbutton', {
          name: 'To',
          exact: true
        })
        .fill('10')
      await editor
        .getByRole('textbox', {
          name: 'Mapping text 2',
          exact: true
        })
        .fill('Normal')
      await editor
        .getByRole('button', {
          name: 'Move mapping up 2',
          exact: true
        })
        .click()
      assert.equal(
        await editor
          .getByRole('textbox', {
            name: 'Mapping text 1',
            exact: true
          })
          .inputValue(),
        'Normal'
      )
      await editor
        .getByRole('button', {
          name: 'Add mapping',
          exact: true
        })
        .click()
      await page
        .getByRole('menuitem', {
          name: 'Value',
          exact: true
        })
        .click()
      await editor
        .getByRole('textbox', {
          name: 'Mapping value 3',
          exact: true
        })
        .fill('0')
      await editor
        .getByRole('textbox', {
          name: 'Mapping text 3',
          exact: true
        })
        .fill('Off')
      await choose(
        page,
        editor.getByRole('combobox', {
          name: 'Calculation',
          exact: true
        }),
        'Latest non-null value'
      )
      await editor.locator('.query-visualization').getByText('Normal', { exact: true }).waitFor()
      await choose(
        page,
        editor.getByRole('combobox', {
          name: 'Calculation',
          exact: true
        }),
        'Latest value'
      )
      await metric.waitFor()
      await editor
        .getByRole('button', {
          name: 'Add mapping',
          exact: true
        })
        .click()
      await page
        .getByRole('menuitem', {
          name: 'Null',
          exact: true
        })
        .click()
      await editor
        .getByRole('button', {
          name: 'Remove mapping 4',
          exact: true
        })
        .click()
      assert.equal(
        await editor
          .getByRole('combobox', {
            name: 'Mapping type 4',
            exact: true
          })
          .count(),
        0
      )

      for (const width of [1600, 390]) {
        await page.setViewportSize({
          width,
          height: 1000
        })
        assert.equal(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          true
        )
        await page.screenshot({
          path: `/tmp/observed-value-mappings-${width}.png`,
          fullPage: true
        })
      }

      await editor
        .getByRole('button', {
          name: 'Apply panel',
          exact: true
        })
        .click()
      await editor.waitFor({ state: 'hidden' })
      await page
        .getByRole('button', {
          name: 'Save dashboard',
          exact: true
        })
        .click()
      await page
        .getByRole('button', {
          name: 'Edit dashboard',
          exact: true
        })
        .waitFor()
      assert.deepEqual(
        view.saved().panels[0].options.valueMappings.map(item => item.type),
        ['range', 'null', 'value']
      )
      await page.reload()
      await page
        .getByRole('button', {
          name: 'Edit dashboard',
          exact: true
        })
        .click()
      const reopened = await openEditor(page)
      assert.equal(
        await reopened
          .getByRole('textbox', {
            name: 'Mapping text 2',
            exact: true
          })
          .inputValue(),
        'Metric offline'
      )
      await choose(
        page,
        reopened.getByRole('combobox', {
          name: 'Select visualization',
          exact: true
        }),
        'Table'
      )
      await choose(
        page,
        reopened.getByRole('combobox', {
          name: 'Cell display',
          exact: true
        }),
        'Colored text'
      )
      const cell = reopened.getByRole('cell', {
        name: 'Metric offline',
        exact: true
      })
      await cell.waitFor()
      // Switching visualization can replace table cells; inspect the current rendered node.
      await page.waitForFunction(() =>
        [...document.querySelectorAll('[role="dialog"] td span')].some(
          element =>
            element.textContent?.trim() === 'Metric offline'
            && getComputedStyle(element).color === 'rgb(115, 191, 105)'
        )
      )
      await reopened
        .getByRole('tab', {
          name: 'Field settings',
          exact: true
        })
        .click()
      await choose(
        page,
        reopened.getByRole('button', {
          name: 'Field to customize',
          exact: true
        }),
        'value'
      )
      await reopened
        .getByRole('switch', {
          name: 'Override value mappings',
          exact: true
        })
        .click()
      await cell.waitFor({ state: 'hidden' })
      await reopened
        .getByRole('button', {
          name: 'Apply panel',
          exact: true
        })
        .click()
      await reopened.waitFor({ state: 'hidden' })
      await page
        .getByRole('button', {
          name: 'Save dashboard',
          exact: true
        })
        .click()
      await page
        .getByRole('button', {
          name: 'Edit dashboard',
          exact: true
        })
        .waitFor()
      assert.deepEqual(view.saved().panels[0].options.fieldOptions.value.valueMappings, [])
      assert.deepEqual(view.issues, [])
    } finally {
      await browser.close()
    }
  }
)

test(
  'mapped long null labels fit gauges and bar gauges at desktop and mobile widths',
  { timeout: 60000 },
  async () => {
    const browser = await chromium.launch(launchOptions)
    const label = 'Metric unavailable until the next reading'

    try {
      for (const type of ['gauge', 'bargauge']) {
        const definition = structuredClone(state.dashboard)
        definition.panels[0].type = type
        definition.panels[0].options.valueMappings = [
          {
            type: 'null',
            text: label,
            color: '#ff0000'
          }
        ]
        const view = await fixture(browser, definition, [null])

        for (const width of [1600, 390]) {
          await view.page.setViewportSize({
            width,
            height: 1000
          })
          const text = view.page.locator('.query-visualization').getByText(label, { exact: true })
          await text.waitFor()
          assert.equal(
            await text.evaluate(element => getComputedStyle(element).color),
            'rgb(255, 0, 0)'
          )
          const bounds = await text.boundingBox()
          assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width)
          assert.equal(
            await view.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
            true
          )
        }

        assert.deepEqual(view.issues, [])
        await view.page.context().close()
      }
    } finally {
      await browser.close()
    }
  }
)

test(
  'image visualization previews URLs and uploads, saves portable content and fits desktop/mobile',
  { timeout: 120000 },
  async () => {
    const browser = await chromium.launch(launchOptions)
    const png = readFileSync(new URL('../../public/icons/icon_192x192.png', import.meta.url))

    try {
      const definition = structuredClone(state.dashboard)
      definition.panels[0].type = 'image'
      definition.panels[0].query = ''
      definition.panels[0].dataSourceId = null
      const view = await fixture(browser, definition)
      const { page } = view
      await page.context().route('https://images.example.test/plan.png', route =>
        route.fulfill({
          contentType: 'image/png',
          body: png
        })
      )
      let queryRequests = 0
      page.on('request', (request) => {
        if (new URL(request.url()).pathname === '/api/observe/queries') {
          queryRequests++
        }
      })
      let editor = await openEditor(page)
      assert.equal(
        await editor
          .getByRole('tab', {
            name: 'Queries',
            exact: true
          })
          .count(),
        0
      )
      await editor
        .getByRole('textbox', {
          name: 'Image URL',
          exact: true
        })
        .fill('https://images.example.test/plan.png')
      await editor
        .getByRole('textbox', {
          name: 'Alternative text',
          exact: true
        })
        .fill('Example floor plan')
      let image = editor.getByRole('img', {
        name: 'Example floor plan',
        exact: true
      })
      await image.waitFor()
      await page.waitForFunction(
        () => document.querySelector('[aria-label="Image panel"] img')?.naturalWidth > 0
      )
      assert.equal(await image.evaluate(element => getComputedStyle(element).objectFit), 'contain')
      await choose(
        page,
        editor.getByRole('combobox', {
          name: 'Image fit',
          exact: true
        }),
        'Fill panel'
      )
      assert.equal(await image.evaluate(element => getComputedStyle(element).objectFit), 'cover')
      await editor
        .getByRole('button', {
          name: 'Apply panel',
          exact: true
        })
        .click()
      await editor.waitFor({ state: 'hidden' })
      await page
        .getByRole('button', {
          name: 'Save dashboard',
          exact: true
        })
        .click()
      await page
        .getByRole('button', {
          name: 'Edit dashboard',
          exact: true
        })
        .waitFor()
      assert.equal(view.saved().panels[0].dataSourceId, null)
      assert.equal(
        view.saved().panels[0].options.imageSource,
        'https://images.example.test/plan.png'
      )
      await page.reload()
      await page
        .getByRole('img', {
          name: 'Example floor plan',
          exact: true
        })
        .waitFor()
      await page
        .getByRole('button', {
          name: 'Edit dashboard',
          exact: true
        })
        .click()
      editor = await openEditor(page)
      await choose(
        page,
        editor.getByRole('combobox', {
          name: 'Image source',
          exact: true
        }),
        'Upload image'
      )
      await editor.locator('input[type="file"]').setInputFiles({
        name: 'floor-plan.png',
        mimeType: 'image/png',
        buffer: png
      })
      image = editor.getByRole('img', {
        name: 'Example floor plan',
        exact: true
      })
      await image.waitFor()
      await page.waitForFunction(() =>
        [...document.querySelectorAll('[aria-label="Image panel"] img')].some(image =>
          image.src.startsWith('data:image/png;base64,')
        )
      )

      for (const width of [1600, 390]) {
        await page.setViewportSize({
          width,
          height: 1000
        })
        assert.equal(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          true
        )
        const bounds = await image.boundingBox()
        assert.ok(bounds.width > 0 && bounds.x >= 0 && bounds.x + bounds.width <= width)
        await page.screenshot({
          path: `/tmp/observed-image-panel-${width}.png`,
          fullPage: true
        })
      }

      await editor
        .getByRole('button', {
          name: 'Apply panel',
          exact: true
        })
        .click()
      await editor.waitFor({ state: 'hidden' })
      await page
        .getByRole('button', {
          name: 'Save dashboard',
          exact: true
        })
        .click()
      await page
        .getByRole('button', {
          name: 'Edit dashboard',
          exact: true
        })
        .waitFor()
      assert.equal(
        view.saved().panels[0].options.imageSource,
        'data:image/png;base64,' + png.toString('base64')
      )
      assert.deepEqual(view.saved().panels[0].additionalQueries, [])
      await page.reload()
      await page
        .getByRole('img', {
          name: 'Example floor plan',
          exact: true
        })
        .waitFor()
      assert.equal(queryRequests, 0)
      await page
        .getByRole('button', {
          name: 'Edit dashboard',
          exact: true
        })
        .click()
      editor = await openEditor(page)
      await editor
        .getByRole('button', {
          name: 'Remove image',
          exact: true
        })
        .click()
      await editor
        .getByRole('heading', {
          name: 'Choose an image',
          exact: true
        })
        .waitFor()
      await editor
        .getByRole('button', {
          name: 'Apply panel',
          exact: true
        })
        .click()
      await page.getByText('Enter an image URL or upload an image.', { exact: true }).waitFor()
      assert.equal(await editor.isVisible(), true)
      await choose(
        page,
        editor.getByRole('combobox', {
          name: 'Image source',
          exact: true
        }),
        'Image URL'
      )
      await editor
        .getByRole('textbox', {
          name: 'Image URL',
          exact: true
        })
        .fill('javascript:invalid')
      await choose(
        page,
        editor.getByRole('combobox', {
          name: 'Select visualization',
          exact: true
        }),
        'Text'
      )
      await editor
        .getByRole('button', {
          name: 'Apply panel',
          exact: true
        })
        .click()
      await editor.waitFor({ state: 'hidden' })
      await page
        .getByRole('button', {
          name: 'Save dashboard',
          exact: true
        })
        .click()
      await page
        .getByRole('button', {
          name: 'Edit dashboard',
          exact: true
        })
        .waitFor()
      assert.equal(view.saved().panels[0].options.imageSource, undefined)
      assert.deepEqual(view.issues, [])
    } finally {
      await browser.close()
    }
  }
)
