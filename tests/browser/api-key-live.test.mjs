import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { request } from 'playwright-core'
import { baseUrl } from './environment.mjs'
import {
  QueryFrameReader,
  decodeQueryBatch,
  queryOverviewType
} from '../../shared/transport/query-stream.ts'

const database = process.env.EXTERNAL_API_TEST_DATABASE_URL
const key = process.env.EXTERNAL_API_TEST_KEY

test(
  'external API key authenticates resources, preserves sessions and records a non-user actor',
  {
    skip: !database,
    timeout: 90000
  },
  async () => {
    assert.ok(new URL(database).pathname.endsWith('_test'))
    assert.ok(
      key && key.startsWith('isolated-'),
      'Use the synthetic key configured on the isolated QA server'
    )
    const api = await request.newContext({
      baseURL: baseUrl,
      extraHTTPHeaders: { 'x-api-key': key }
    })
    const admin = await request.newContext({ baseURL: baseUrl })
    const anonymous = await request.newContext({ baseURL: baseUrl })
    const upstream = createServer((_req, res) => {
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(
        JSON.stringify({
          results: [
            {
              series: [
                {
                  name: 'acc',
                  columns: ['time', 'value'],
                  values: [[new Date().toISOString(), 1.25]]
                }
              ]
            }
          ]
        })
      )
    })
    await new Promise(resolve => upstream.listen(0, '127.0.0.1', resolve))

    try {
      assert.equal(
        (await api.get('/api/dashboards')).status(),
        403,
        'Complete first administrator setup'
      )
      const setup = await admin.post('/api/auth/setup', {
        data: {
          name: 'Integration QA',
          email: 'integration@example.test',
          password: 'Isolated-external-password-123!'
        }
      })
      assert.equal(setup.status(), 200)
      const setupEnvelope = await setup.json()
      assert.deepEqual(Object.keys(setupEnvelope).sort(), ['code', 'data', 'message', 'success'])
      assert.equal(setupEnvelope.success, true)
      assert.equal(setupEnvelope.code, 200)
      const user = (await setup.json()).data.user
      const publicConfig = (await (await admin.get('/api/auth/config')).json()).data
      assert.equal(JSON.stringify(publicConfig).includes(key), false)
      assert.equal('apiKey' in publicConfig, false)

      for (const invalid of ['', 'invalid', key + ',' + key]) {
        const response = await admin.get('/api/dashboards', { headers: { 'x-api-key': invalid } })
        assert.equal(
          response.status(),
          401,
          'Invalid key must not fall back to the valid session cookie'
        )
        assert.match(response.headers()['www-authenticate'], /^ApiKey /)
      }

      assert.equal(
        (await admin.get('/api/dashboards?apiKey=' + encodeURIComponent(key))).status(),
        422
      )

      for (const path of [
        '/api/auth/me',
        '/api/auth/session',
        '/api/auth/config',
        '/api/auth/mfa',
        '/api/auth/sessions',
        '/api/auth/providers'
      ]) {
        assert.equal((await api.get(path)).status(), 403, path)
      }

      assert.equal(
        (await anonymous.get('/api/dashboards?apiKey=' + encodeURIComponent(key))).status(),
        401
      )
      assert.equal(
        (await anonymous.post('/api/dashboards', { data: { apiKey: key } })).status(),
        401
      )
      const overview = await api.get('/api/overview')
      assert.equal(overview.status(), 200)
      assert.equal(overview.headers()['set-cookie'], undefined)
      const usersBefore = (await (await api.get('/api/users')).json()).data
      assert.equal(usersBefore.pagination.total, 1, 'API key must not create a fabricated account')
      assert.equal(
        (await api.delete('/api/users/' + user.id)).status(),
        409,
        'Preserve last administrator'
      )
      const sourceResponse = await api.post('/api/data-sources', {
        data: {
          name: 'External synthetic source',
          url: 'http://127.0.0.1:' + upstream.address().port,
          queryLanguage: 'influxql',
          organization: '',
          database: 'sensors'
        }
      })
      assert.equal(sourceResponse.status(), 200)
      const source = (await sourceResponse.json()).data
      const created = await api.post('/api/dashboards', {
        data: {
          name: 'External dashboard',
          description: 'Synthetic integration',
          range: '1h',
          refresh: 0,
          panels: []
        }
      })
      assert.equal(created.status(), 200)
      const dashboard = (await created.json()).data
      assert.equal((await admin.get('/api/dashboards/' + dashboard.id)).status(), 200)
      const deletedResponse = await api.delete('/api/dashboards/' + dashboard.id)
      assert.equal(deletedResponse.status(), 200)
      assert.equal((await deletedResponse.json()).data, null)
      const missing = await api.get('/api/missing-resource?token=private-test-marker')
      assert.equal(missing.status(), 403)
      const failureEnvelope = await missing.json()
      assert.equal(failureEnvelope.success, false)
      assert.ok(Array.isArray(failureEnvelope.error.stack))
      assert.equal('data' in failureEnvelope, false)
      assert.equal(JSON.stringify(failureEnvelope).includes('private-test-marker'), false)
      assert.equal((await api.post('/api/dashboards/' + dashboard.id + '/restore')).status(), 200)
      const query = {
        dataSourceId: source.id,
        query: 'SELECT value FROM acc',
        range: '1h'
      }
      const streamed = await api.post('/api/queries', {
        data: query,
        headers: { accept: queryOverviewType }
      })
      assert.equal(streamed.status(), 200)
      const reader = new QueryFrameReader()
      const batches = reader.push(await streamed.body()).map(decodeQueryBatch)
      reader.finish()
      const snapshotId = batches.at(-1)?.overview?.snapshotId
      assert.ok(snapshotId)
      const exact = await api.get('/api/queries/results/' + snapshotId)
      assert.equal(exact.status(), 200)
      assert.equal((await exact.json()).data.rows[0].value, 1.25)
      assert.equal(
        (await admin.get('/api/queries/results/' + snapshotId)).status(),
        410,
        'User snapshots and external snapshots must remain isolated'
      )
      const abort = new AbortController()

      try {
        const stream = await fetch(baseUrl + '/api/notifications/stream', {
          headers: { 'x-api-key': key },
          signal: abort.signal
        })
        assert.equal(stream.status, 200)
        const body = stream.body.getReader()
        const first = await body.read()
        assert.match(new TextDecoder().decode(first.value), /event: notifications/)
        await body.cancel()
      } finally {
        abort.abort()
      }

      const activity = (
        await (await api.get('/api/activity-logs?q=External%20System&limit=100')).json()
      ).data
      assert.ok(activity.items.length >= 4)

      for (const entry of activity.items) {
        assert.deepEqual(entry.actor, {
          type: 'external',
          name: 'External System'
        })
      }

      assert.equal(
        activity.items.some(entry => entry.area === 'authentication'),
        false
      )
      const sessions = (await (await admin.get('/api/auth/sessions')).json()).data
      assert.equal(sessions.pagination.total, 1, 'Resource key requests do not issue sessions')
      assert.equal(JSON.stringify(activity).includes(key), false)
      assert.equal((await admin.get('/api/auth/me')).status(), 200)
    } finally {
      await api.dispose()
      await admin.dispose()
      await anonymous.dispose()
      await new Promise(resolve => upstream.close(resolve))
    }
  }
)
