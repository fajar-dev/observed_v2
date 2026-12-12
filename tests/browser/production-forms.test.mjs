import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { createServer } from 'node:http'
import { SMTPServer } from 'smtp-server'
import { chromium } from 'playwright-core'
import { baseUrl, launchOptions } from './environment.mjs'

const connection = process.env.ROLE_TEST_DATABASE_URL

test(
  'production forms save sources, Alert Hooks, imports and multi-recipient alert emails through the API',
  {
    skip: !connection,
    timeout: 120000
  },
  async () => {
    assert.ok(new URL(connection).pathname.endsWith('_test'))
    const browser = await chromium.launch(launchOptions)
    let reading = 0.28
    let missingReadings = false
    const messages = []
    const smtp = new SMTPServer({
      disabledCommands: ['STARTTLS'],
      allowInsecureAuth: true,
      onAuth(auth, _session, callback) {
        callback(
          auth.username === 'qa-user' && auth.password === 'qa-smtp-password'
            ? null
            : new Error('Invalid login'),
          { user: 'qa-user' }
        )
      },
      onData(stream, session, callback) {
        let body = ''
        stream.on('data', (chunk) => {
          body += chunk.toString()
        })
        stream.on('end', () => {
          messages.push({
            recipients: session.envelope.rcptTo.map(item => item.address),
            body
          })
          callback()
        })
      }
    })
    smtp.on('error', () => {})
    await new Promise(resolve => smtp.listen(0, '127.0.0.1', resolve))
    const influx = createServer((request, response) => {
      request.resume()
      request.on('end', () => {
        response.writeHead(200, { 'Content-Type': 'text/csv' })

        if (missingReadings) {
          response.end(
            '#datatype,string,long,dateTime:RFC3339,double\n,result,table,_time,_value\n'
          )

          return
        }

        response.end(
          '#datatype,string,long,dateTime:RFC3339,double\n,result,table,_time,_value\n,,0,'
          + new Date().toISOString()
          + ','
          + reading
          + '\n'
        )
      })
    })
    await new Promise(resolve => influx.listen(0, '127.0.0.1', resolve))
    const cleanup = []
    let context

    try {
      context = await browser.newContext({
        viewport: {
          width: 1440,
          height: 1000
        }
      })
      const api = async (path, method = 'GET', data) => {
        const response = await context.request.fetch(baseUrl + '/api/' + path, {
          method,
          ...(data === undefined ? {} : { data })
        })
        assert.ok(response.ok(), path + ': ' + (await response.text()))
        const body = await response.text()

        return body ? JSON.parse(body).data : undefined
      }

      const config = await api('auth/config')
      await api('auth/' + (config.setupRequired ? 'setup' : 'sign-in'), 'POST', {
        email: 'notifications@example.test',
        password: 'notification-test-password',
        ...(config.setupRequired ? { name: 'Production analyst' } : {})
      })
      const page = await context.newPage()
      const errors = []
      page.on('pageerror', error => errors.push(error.message))
      page.on('console', (message) => {
        if (message.type() === 'error') {
          errors.push(message.text())
        }
      })
      await page.goto(baseUrl + '/settings')
      await page
        .getByRole('button', {
          name: 'Add data source',
          exact: true
        })
        .first()
        .click()
      const sourceDialog = page.getByRole('dialog', {
        name: 'Add data source',
        exact: true
      })
      const sourceName = 'Production service metrics ' + randomUUID().slice(0, 8)
      await sourceDialog.getByRole('textbox', { name: /^Name/ }).fill(sourceName)
      await sourceDialog
        .getByRole('textbox', { name: /^URL/ })
        .fill('http://127.0.0.1:' + influx.address().port)
      await sourceDialog.getByRole('textbox', { name: /^Organization/ }).fill('service-monitoring')
      await sourceDialog.getByRole('textbox', { name: /^Default bucket/ }).fill('service-metrics')
      await sourceDialog.getByLabel('API token', { exact: false }).fill('qa-only-influx-token')
      await sourceDialog
        .getByRole('button', {
          name: 'Save data source',
          exact: true
        })
        .click()
      await sourceDialog.waitFor({ state: 'hidden' })
      const source = (await api('data-sources')).items.find(item => item.name === sourceName)
      assert.ok(source?.hasSecret)
      cleanup.push('data-sources/' + source.id)
      await page
        .getByRole('button', {
          name: sourceName,
          exact: true
        })
        .click()
      const editSource = page.getByRole('dialog', {
        name: 'Edit data source',
        exact: true
      })
      await editSource.getByRole('textbox', { name: /^Name/ }).fill(sourceName + ' edited')
      await editSource
        .getByRole('button', {
          name: 'Save data source',
          exact: true
        })
        .click()
      await editSource.waitFor({ state: 'hidden' })
      assert.ok((await api('data-sources')).items.find(item => item.id === source.id)?.hasSecret)
      const sourceRow = page.getByRole('row').filter({
        has: page.getByRole('button', {
          name: sourceName + ' edited',
          exact: true
        })
      })
      const tested = page.waitForResponse(response =>
        response.url().endsWith('/data-sources/' + source.id + '/test')
      )
      await sourceRow
        .getByRole('button', {
          name: 'Test connection',
          exact: true
        })
        .click()
      assert.equal((await tested).status(), 200)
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
        .click()
      const accountDialog = page.getByRole('dialog', {
        name: 'Add alert hook',
        exact: true
      })
      const accountName = 'QA Alert Hook ' + randomUUID().slice(0, 8)
      await accountDialog.getByRole('textbox', { name: /^Name/ }).fill(accountName)
      const hookRecipients = accountDialog.getByRole('textbox', { name: /^Email recipients/ })

      for (const address of ['analyst@example.test', 'owner@example.test']) {
        await hookRecipients.fill(address)
        await hookRecipients.press('Enter')
      }

      await accountDialog.getByRole('textbox', { name: /^SMTP host/ }).fill('127.0.0.1')
      await accountDialog.getByRole('combobox', { name: /^Encryption/ }).click()
      await page
        .getByRole('option', {
          name: 'None',
          exact: true
        })
        .click()
      await accountDialog
        .getByRole('spinbutton', { name: /^Port/ })
        .fill(String(smtp.server.address().port))
      await accountDialog.getByRole('textbox', { name: /^Username/ }).fill('qa-user')
      await accountDialog.getByLabel('Password', { exact: true }).fill('qa-smtp-password')
      await accountDialog
        .getByRole('textbox', { name: /^Sender email/ })
        .fill('alerts@example.test')
      await page.screenshot({
        path: '/tmp/observed-alert-hook.png',
        fullPage: true
      })
      await accountDialog
        .getByRole('button', {
          name: 'Save',
          exact: true
        })
        .click()
      await accountDialog.waitFor({ state: 'hidden' })
      const account = (await api('alert-hooks')).items.find(item => item.name === accountName)
      assert.ok(account?.hasSecret)
      assert.equal('password' in account, false)
      assert.equal('ciphertext' in account, false)
      cleanup.push('alert-hooks/' + account.id)
      const accountRow = page.getByRole('row').filter({ hasText: accountName })
      await accountRow
        .getByRole('button', {
          name: 'Alert hook actions',
          exact: true
        })
        .click()
      await page
        .getByRole('menuitem', {
          name: 'Edit',
          exact: true
        })
        .click()
      const editAccount = page.getByRole('dialog', {
        name: 'Edit alert hook',
        exact: true
      })
      await editAccount.getByRole('textbox', { name: /^Name/ }).fill(accountName + ' edited')
      await editAccount
        .getByRole('button', {
          name: 'Save',
          exact: true
        })
        .click()
      await editAccount.waitFor({ state: 'hidden' })
      assert.ok((await api('alert-hooks')).items.find(item => item.id === account.id)?.hasSecret)
      const verified = page.waitForResponse(response =>
        response.url().endsWith('/alert-hooks/' + account.id + '/test')
      )
      await accountRow
        .getByRole('button', {
          name: 'Test connection',
          exact: true
        })
        .click()
      assert.equal((await verified).status(), 200)
      assert.equal(messages.length, 0, 'Connection verification must not send mail')
      const query = 'from(bucket: "service-metrics") |> range(start: -1h)'
      await page.goto(baseUrl + '/dashboards')
      await page
        .getByRole('button', {
          name: 'New dashboard',
          exact: true
        })
        .click()
      await page
        .getByRole('menuitem', {
          name: 'Import JSON',
          exact: true
        })
        .click()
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
      const imageSource =
        'data:image/png;base64,'
        + readFileSync(new URL('../../public/icons/icon_192x192.png', import.meta.url)).toString(
          'base64'
        )
      const foreignSource = randomUUID()
      const importedDefinition = {
        name: 'Production service dashboard',
        description: '',
        range: '1h',
        refresh: 0,
        panels: [
          {
            id: randomUUID(),
            title: 'Instance latency',
            type: 'stat',
            span: 6,
            height: 5,
            dataSourceId: foreignSource,
            dataSourceVariable: 'dsMetrics',
            query,
            additionalQueries: [],
            options: {
              valueMappings: [
                {
                  type: 'range',
                  from: 0,
                  to: 1,
                  text: 'Stable reading',
                  color: '#73bf69'
                },
                {
                  type: 'null',
                  text: 'Unavailable'
                }
              ],
              fieldOptions: {
                _value: {
                  valueMappings: [
                    {
                      type: 'value',
                      value: 0.28,
                      text: 'Stable reading',
                      color: '#73bf69'
                    }
                  ]
                }
              }
            }
          },
          {
            id: randomUUID(),
            title: 'Floor plan',
            type: 'image',
            span: 6,
            height: 5,
            dataSourceId: null,
            query: '',
            additionalQueries: [],
            options: {
              imageSource,
              imageAlt: 'Floor plan',
              imageFit: 'contain'
            }
          }
        ],
        variables: [
          {
            name: 'dsMetrics',
            type: 'datasource',
            label: 'Source',
            values: [foreignSource],
            current: foreignSource
          },
          {
            name: 'Bucket',
            type: 'query',
            query: 'buckets()',
            label: '',
            values: ['old-bucket'],
            current: 'old-bucket',
            dataSourceId: foreignSource
          },
          {
            name: 'server',
            type: 'query',
            query: 'choices ${Bucket}',
            label: '',
            values: ['old-host'],
            current: '$__all',
            includeAll: true,
            multi: true,
            dataSourceId: foreignSource
          }
        ]
      }
      await importer
        .getByRole('textbox', {
          name: 'Dashboard JSON',
          exact: true
        })
        .fill(JSON.stringify(importedDefinition))
      await importer
        .getByRole('combobox', {
          name: 'Default data source',
          exact: true
        })
        .click()
      await page
        .getByRole('option', {
          name: sourceName + ' edited',
          exact: true
        })
        .click()
      await importer
        .getByRole('button', {
          name: 'Preview import',
          exact: true
        })
        .click()
      await importer
        .getByRole('combobox', {
          name: 'Source for variable Bucket',
          exact: true
        })
        .waitFor()
      assert.match(
        await importer
          .getByRole('combobox', {
            name: 'Source for variable Bucket',
            exact: true
          })
          .innerText(),
        /Variable: Source/
      )
      await importer
        .getByRole('button', {
          name: 'Import dashboard',
          exact: true
        })
        .click()
      await page.waitForURL(url => /^\/dashboards\/[a-f0-9-]+$/.test(url.pathname))
      const importedId = new URL(page.url()).pathname.split('/').pop()
      cleanup.push('dashboards/' + importedId)
      const imported = await api('dashboards/' + importedId)
      assert.equal(imported.panels[0].dataSourceId, source.id)
      assert.deepEqual(
        imported.panels[0].options.valueMappings,
        importedDefinition.panels[0].options.valueMappings
      )
      assert.deepEqual(
        imported.panels[0].options.fieldOptions._value.valueMappings,
        importedDefinition.panels[0].options.fieldOptions._value.valueMappings
      )
      await page.getByText('Stable reading', { exact: true }).first().waitFor()
      await page.reload()
      await page.getByText('Stable reading', { exact: true }).first().waitFor()
      assert.equal(imported.panels[1].dataSourceId, null)
      assert.equal(imported.panels[1].options.imageSource, imageSource)
      await page
        .getByRole('img', {
          name: 'Floor plan',
          exact: true
        })
        .waitFor()
      assert.equal(imported.variables[0].current, source.id)
      assert.equal(imported.variables[1].dataSourceId, source.id)
      assert.equal(imported.variables[2].dataSourceId, source.id)
      assert.equal(imported.variables[1].dataSourceVariable, 'dsMetrics')
      assert.equal(JSON.stringify(imported).includes(foreignSource), false)
      const invalidSave = await context.request.post(baseUrl + '/api/dashboards', {
        data: importedDefinition
      })
      assert.equal(invalidSave.status(), 422)
      const invalidMessage = (await invalidSave.json()).error.message
      assert.match(invalidMessage, /Panel "Instance latency"/)
      assert.match(invalidMessage, /Variable "Bucket"/)
      await api('dashboards/' + importedId, 'PUT', {
        ...imported,
        panels: imported.panels.map(panel => ({
          ...panel,
          dataSourceId: null
        })),
        variables: imported.variables.map(variable =>
          variable.type === 'query'
            ? {
                ...variable,
                dataSourceId: null
              }
            : variable
        )
      })
      const referencedSource = await context.request.delete(
        baseUrl + '/api/data-sources/' + source.id
      )
      assert.equal(
        referencedSource.status(),
        409,
        'A selected source variable must retain a database dependency even without static fallbacks'
      )

      await page.getByText('Instance latency', { exact: true }).first().waitFor()
      await page.goto(baseUrl + '/alerts?new=1')
      const alertEditor = page.getByRole('dialog', {
        name: 'New alert rule',
        exact: true
      })
      const alertName = 'Production latency threshold ' + randomUUID().slice(0, 8)
      await alertEditor.getByRole('textbox', { name: /^Rule name/ }).fill(alertName)
      await alertEditor
        .getByRole('combobox', {
          name: 'Data source',
          exact: true
        })
        .click()
      await page
        .getByRole('option', {
          name: sourceName + ' edited',
          exact: true
        })
        .click()
      await alertEditor
        .getByRole('tab', {
          name: 'Code',
          exact: true
        })
        .click()
      await alertEditor
        .getByRole('textbox', {
          name: 'Query',
          exact: true
        })
        .fill(query)
      await alertEditor
        .getByRole('combobox', {
          name: 'Delivery method',
          exact: true
        })
        .click()
      await page
        .getByRole('option', {
          name: 'Email',
          exact: true
        })
        .click()
      await alertEditor
        .getByRole('combobox', {
          name: /^Email hook/
        })
        .click()
      await page
        .getByRole('option', {
          name: accountName + ' edited',
          exact: true
        })
        .click()
      await page.screenshot({
        path: '/tmp/observed-alert-email-recipients.png',
        fullPage: true
      })
      const scheduled = alertEditor.getByRole('switch', {
        name: 'Enable scheduled evaluation',
        exact: true
      })

      if ((await scheduled.getAttribute('aria-checked')) === 'true') {
        await scheduled.click()
      }

      const previewed = page.waitForResponse(response =>
        response.url().endsWith('/alert-rules/preview')
      )
      await alertEditor
        .getByRole('button', {
          name: 'Preview condition',
          exact: true
        })
        .click()
      assert.equal((await previewed).status(), 200)
      await alertEditor
        .getByRole('button', {
          name: 'Save rule',
          exact: true
        })
        .click()
      await alertEditor.waitFor({ state: 'hidden' })
      await page.waitForURL(url => url.pathname === '/alerts' && !url.searchParams.has('new'))
      const ruleSummary = (await api('alert-rules')).items.find(item => item.name === alertName)
      assert.ok(ruleSummary)
      const rule = await api('alert-rules/' + ruleSummary.id)
      assert.equal(rule.enabled, false)
      assert.deepEqual(rule.delivery, {
        method: 'email',
        emailHookId: account.id
      })
      assert.equal('emailRecipients' in rule, false)
      assert.deepEqual(
        (await api('alert-hooks')).items.find(item => item.id === account.id).recipients,
        ['analyst@example.test', 'owner@example.test']
      )
      assert.equal(messages.length, 0, 'Preview and a paused rule must not send mail')
      assert.equal(
        (await context.request.delete(baseUrl + '/api/alert-hooks/' + account.id)).status(),
        409
      )
      await api('alert-rules/' + rule.id, 'PUT', {
        ...rule,
        enabled: true,
        threshold: 0.2,
        pendingFor: 0
      })
      await api('alert-rules/' + rule.id + '/evaluate', 'POST')
      assert.equal(messages.length, 2)
      assert.ok(
        messages.every(
          message =>
            message.recipients.length === 1 && /Subject: \[Observed\] Firing:/.test(message.body)
        )
      )
      await api('alert-rules/' + rule.id + '/evaluate', 'POST')
      assert.equal(messages.length, 2, 'A repeated firing must not resend successful emails')
      reading = 0.1
      await api('alert-rules/' + rule.id + '/evaluate', 'POST')
      assert.equal(messages.length, 4)
      assert.ok(
        messages.slice(2).every(message => /Subject: \[Observed\] Recovered:/.test(message.body))
      )

      for (const message of messages) {
        const decoded = message.body.replace(/=\r?\n/g, '').replace(/=3D/g, '=')
        const recipient = message.recipients[0]
        const other =
          recipient === 'analyst@example.test' ? 'owner@example.test' : 'analyst@example.test'
        assert.ok(decoded.includes(`Sent to ${recipient} by Observed.`))
        assert.ok(!decoded.includes(other), 'Another recipient must not appear in the message')
        assert.ok(
          decoded.includes(
            'https://res.cloudinary.com/do8klrf5z/image/upload/v1795765045/logo-full_ypfg5v.png'
          )
        )
        assert.ok(decoded.includes('Please do not reply to this email.'))
      }

      cleanup.push('alert-rules/' + rule.id)
      const availability = await api('alert-rules', 'POST', {
        ...rule,
        name: 'Data availability ' + randomUUID().slice(0, 8),
        query:
          'from(bucket: v.defaultBucket) |> range(start: v.timeRangeStart, stop: v.timeRangeStop) |> last()',
        condition: 'no_data',
        noDataFor: 300,
        pendingFor: 0,
        enabled: false
      })
      cleanup.push('alert-rules/' + availability.id)
      missingReadings = true
      const availabilityPreview = await api('alert-rules/preview', 'POST', availability)
      assert.equal(availabilityPreview.state, 'firing')
      assert.equal(
        Date.parse(availabilityPreview.queryResult.timeRange.to)
        - Date.parse(availabilityPreview.queryResult.timeRange.from),
        300000
      )
      assert.equal(messages.length, 4, 'Availability preview must not deliver')
      await api('alert-rules/' + availability.id, 'PUT', {
        ...availability,
        enabled: true
      })
      await api('alert-rules/' + availability.id + '/evaluate', 'POST')
      await api('alert-rules/' + availability.id + '/evaluate', 'POST')
      assert.equal(messages.length, 6, 'No-data firing is deduplicated per recipient')
      missingReadings = false
      await api('alert-rules/' + availability.id + '/evaluate', 'POST')
      assert.equal(messages.length, 8)
      const availabilityEvents = (await api('notifications')).items.filter(
        item => item.alertRuleId === availability.id
      )
      assert.deepEqual(
        availabilityEvents.map(item => item.state),
        ['recovered', 'firing']
      )
      assert.ok(
        availabilityEvents.every(item => item.condition === 'no_data' && item.threshold === 300)
      )
      assert.ok(availabilityEvents[0].lastSeen)
      const persistedAvailability = await api('alert-rules/' + availability.id)
      assert.equal(persistedAvailability.noDataFor, 300)
      assert.equal(persistedAvailability.evaluation.condition, 'no_data')
      assert.ok(messages.slice(4).every(message => message.body.includes('No data for')))
      await page.reload()
      await page.getByText(alertName, { exact: true }).waitFor()
      const alertRow = page.getByRole('row').filter({ hasText: alertName })
      await alertRow
        .getByRole('button', {
          name: 'Alert actions',
          exact: true
        })
        .click()
      await page
        .getByRole('menuitem', {
          name: 'Remove',
          exact: true
        })
        .click()
      const deletion = page.getByRole('dialog', {
        name: 'Remove ' + alertName + '?',
        exact: true
      })
      await deletion
        .getByRole('button', {
          name: 'Remove',
          exact: true
        })
        .click()
      await deletion.waitFor({ state: 'hidden' })
      assert.equal(
        (await api('alert-rules')).items.some(item => item.id === rule.id),
        false
      )
      assert.deepEqual(errors, [])
      console.log(
        'Live production forms passed: source forms, encrypted SMTP create/edit/verify, JSON import, multi-recipient firing/recovery captured locally. No external emails sent.'
      )
    } finally {
      if (context) {
        for (const resource of cleanup.reverse()) {
          await context.request.delete(baseUrl + '/api/' + resource).catch(() => undefined)
        }
      }

      await browser.close()
      await new Promise(resolve => influx.close(resolve))
      await new Promise(resolve => smtp.close(resolve))
    }
  }
)
