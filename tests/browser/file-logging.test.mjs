import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createServer } from 'node:http'
import { setTimeout as delay } from 'node:timers/promises'
import { baseUrl } from './environment.mjs'

const directory = process.env.LOGGING_TEST_DIRECTORY
const enabled = process.env.LOGGING_TEST_ENABLED === 'true'

async function records() {
  const files = await readdir(directory).catch(() => [])
  const rows = await Promise.all(
    files
      .filter(name => /^observed-\d{4}-\d{2}-\d{2}\.log$/.test(name))
      .map(async name =>
        (await readFile(join(directory, name), 'utf8'))
          .trim()
          .split('\n')
          .filter(Boolean)
          .map(line => JSON.parse(line))
      )
  )

  return rows.flat()
}

test(
  'optional daily file logging records real HTTP outcomes without credentials or query/body content',
  {
    skip: !directory,
    timeout: 60000
  },
  async () => {
    assert.ok(directory.includes('observed-production-'), 'Use the isolated logging harness')
    const privateQuery = 'query-private-logging-value'
    const secretPassword = 'body-private-logging-password'
    const response = await fetch(baseUrl + '/api/observe/auth/config?code=' + privateQuery)
    assert.equal(response.status, 200)

    if (!enabled) {
      assert.equal(response.headers.get('x-request-id'), null)
      await delay(100)
      assert.deepEqual(await records(), [])
      assert.deepEqual(await readdir(directory).catch(() => []), [])

      return
    }

    const requestId = response.headers.get('x-request-id')
    assert.match(requestId, /^[a-f0-9-]{36}$/)
    const failed = await fetch(baseUrl + '/api/observe/auth/sign-in?code=' + privateQuery, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'authorization': 'Bearer private-header-value',
        'cookie': 'observe_access=private-cookie-value'
      },
      body: JSON.stringify({
        email: 'logging-private@example.test',
        password: secretPassword
      })
    })
    assert.equal(failed.status, 401)
    const setup = await fetch(baseUrl + '/api/observe/auth/setup', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'Logging operator',
        email: 'logging-admin@example.test',
        password: secretPassword
      })
    })
    assert.equal(setup.status, 200)
    const { user } = await setup.json()
    const cookie = setup.headers
      .getSetCookie()
      .map(value => value.split(';')[0])
      .join('; ')
    const me = await fetch(baseUrl + '/api/observe/auth/me', { headers: { cookie } })
    assert.equal(me.status, 200)

    const upstream = createServer((request, reply) => {
      request.resume()
      request.on('end', () => {
        reply.writeHead(401, { 'content-type': 'application/json' })
        reply.end(JSON.stringify({ message: 'private-upstream-error-value' }))
      })
    })
    await new Promise(resolve => upstream.listen(0, '127.0.0.1', resolve))

    try {
      const source = await fetch(baseUrl + '/api/observe/data-sources', {
        method: 'POST',
        headers: {
          cookie,
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          name: 'Logging test',
          url: 'http://127.0.0.1:' + upstream.address().port,
          queryLanguage: 'flux',
          organization: 'test',
          database: 'metrics',
          secret: 'private-source-secret-value'
        })
      })
      assert.equal(source.status, 200)
      const { id } = await source.json()
      const query = await fetch(baseUrl + '/api/observe/queries', {
        method: 'POST',
        headers: {
          cookie,
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          dataSourceId: id,
          query: 'from(bucket: "private-query-text-value") |> range(start: -1h)',
          range: '1h'
        })
      })
      assert.ok(query.status >= 400)
      let logged = []

      for (let attempt = 0; attempt < 100; attempt++) {
        logged = await records()

        if (
          logged.some(record => record.event === 'data_source.query_failed')
          && logged.some(record => record.data.requestId === me.headers.get('x-request-id'))
        ) {
          break
        }

        await delay(30)
      }

      assert.ok(logged.some(record => record.event === 'application.started'))
      const request = logged.find(
        record => record.event === 'http.request.completed' && record.data.requestId === requestId
      )
      assert.equal(request.data.status, 200)
      assert.ok(request.data.route.includes('/api/observe/auth/config'))
      assert.ok(request.data.durationMs >= 0)
      assert.ok(
        logged.some(
          record =>
            record.event === 'http.request.completed'
            && record.data.status === 401
            && record.level === 'warn'
        )
      )
      assert.ok(
        logged.some(
          record => record.event === 'http.request.completed' && record.data.userId === user.id
        )
      )
      assert.ok(
        logged.some(
          record => record.event === 'data_source.query_failed' && record.data.sourceId === id
        )
      )
      const text = JSON.stringify(logged)

      for (const forbidden of [
        privateQuery,
        secretPassword,
        'logging-private@example.test',
        'private-header-value',
        'private-cookie-value',
        'private-source-secret-value',
        'private-query-text-value',
        'private-upstream-error-value'
      ]) {
        assert.ok(!text.includes(forbidden), forbidden)
      }
    } finally {
      await new Promise(resolve => upstream.close(resolve))
    }
  }
)
