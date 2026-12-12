import { test } from 'node:test'
import assert from 'node:assert/strict'
import { request } from 'playwright-core'
import { baseUrl } from './environment.mjs'

const database = process.env.LIFECYCLE_TEST_DATABASE_URL

test(
  'live lifecycle API enforces active/deleted boundaries, content roles and retained audit actions',
  {
    skip: !database,
    timeout: 90000
  },
  async () => {
    assert.ok(new URL(database).pathname.endsWith('_test'))
    const api = await request.newContext({ baseURL: baseUrl })
    const viewer = await request.newContext({ baseURL: baseUrl })

    try {
      const config = (await (await api.get('/api/auth/config')).json()).data
      assert.equal(config.setupRequired, true, 'Use a fresh isolated lifecycle database')
      const setup = await api.post('/api/auth/setup', {
        data: {
          name: 'Lifecycle QA',
          email: 'lifecycle@example.test',
          password: 'Isolated-lifecycle-password-123!'
        }
      })
      assert.equal(setup.status(), 200)
      const account = await api.post('/api/users', {
        data: {
          name: 'Lifecycle Viewer',
          email: 'lifecycle-viewer@example.test',
          password: 'Isolated-lifecycle-viewer-123!',
          role: 'viewer',
          enabled: true
        }
      })
      assert.equal(account.status(), 200)
      assert.equal(
        (
          await viewer.post('/api/auth/sign-in', {
            data: {
              email: 'lifecycle-viewer@example.test',
              password: 'Isolated-lifecycle-viewer-123!'
            }
          })
        ).status(),
        200
      )
      const source = await api.post('/api/data-sources', {
        data: {
          name: 'Synthetic source',
          url: 'http://127.0.0.1:1',
          queryLanguage: 'flux',
          organization: 'test',
          database: 'sensors'
        }
      })
      assert.equal(source.status(), 200)
      const sourceId = (await source.json()).data.id

      for (const resource of ['dashboards', 'alert-rules']) {
        const data =
          resource === 'dashboards'
            ? {
                name: 'Lifecycle dashboard',
                description: 'Synthetic test',
                range: '1h',
                refresh: 0,
                panels: []
              }
            : {
                name: 'Lifecycle rule',
                dataSourceId: sourceId,
                query: 'sensor_values',
                range: '5m',
                field: 'value',
                operator: 'gt',
                reducer: 'last',
                threshold: 2,
                interval: 60,
                enabled: false,
                delivery: { method: 'in-app' }
              }
        const created = await api.post('/api/' + resource, { data })
        assert.equal(created.status(), 200)
        const { id } = (await created.json()).data
        const path = '/api/' + resource + '/' + id
        assert.equal((await api.delete(path + '/permanent')).status(), 409)
        assert.equal((await viewer.delete(path)).status(), 403)
        assert.equal((await api.delete(path)).status(), 200)
        assert.equal((await api.get(path)).status(), 404)
        assert.equal((await api.put(path, { data })).status(), 404)

        if (resource === 'alert-rules') {
          assert.equal((await api.post(path + '/evaluate')).status(), 404)
        }

        const removed = await api.get('/api/' + resource + '?lifecycle=deleted')
        assert.equal(removed.status(), 200)
        const deleted = (await removed.json()).data
        assert.equal(deleted.items[0].id, id)
        assert.ok(deleted.items[0].deletedAt)
        assert.equal((await viewer.get('/api/' + resource + '?lifecycle=deleted')).status(), 200)
        assert.equal((await viewer.post(path + '/restore')).status(), 403)
        assert.equal((await viewer.delete(path + '/permanent')).status(), 403)
        assert.equal((await api.post(path + '/restore')).status(), 200)
        const restored = await api.get(path)
        assert.equal(restored.status(), 200)

        if (resource === 'alert-rules') {
          assert.equal((await restored.json()).data.enabled, false)
        }

        assert.equal((await api.delete(path)).status(), 200)
        assert.equal((await api.delete(path + '/permanent')).status(), 200)
        assert.equal((await api.post(path + '/restore')).status(), 404)
        assert.equal((await api.get('/api/' + resource + '?lifecycle=all')).status(), 422)
      }

      const events = (await (await api.get('/api/activity-logs?limit=100')).json()).data
      assert.ok(events.items.some(event => event.action === 'restore'))
      assert.ok(events.items.some(event => event.action === 'deletePermanently'))
    } finally {
      await api.dispose()
      await viewer.dispose()
    }
  }
)
