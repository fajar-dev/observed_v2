import { test } from 'node:test'
import assert from 'node:assert/strict'
import { InfluxClient } from '~~/server/features/queries/infrastructure/influx-client'
import { readRemote } from '~~/server/platform/http/remote-transport'
import type { DataSourceInput } from '#shared/domain/data-source'
import { ApplicationError } from '~~/server/domain/application-error'

const source: DataSourceInput = {
  name: 'Test source',
  url: 'http://influx.example.test',
  queryLanguage: 'influxql',
  database: 'metrics',
  organization: ''
}

test('malformed upstream query responses become actionable gateway errors', async () => {
  const client = new InfluxClient(async () => '<html>Unexpected proxy response</html>')
  await assert.rejects(
    client.query(source, {
      query: 'SELECT value FROM metric',
      range: '1h'
    }),
    (error: unknown) => {
      assert.ok(error instanceof ApplicationError)
      assert.equal(error.statusCode, 502)
      assert.match(error.message, /invalid response/)
      assert.doesNotMatch(error.message, /<html>/)

      return true
    }
  )
})

test('response interruption is reported as an upstream failure and its reader is cleaned up', async () => {
  const savedFetch = globalThis.fetch
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.error(new Error('private transport detail'))
    }
  })
  globalThis.fetch = (async () => new Response(stream)) as typeof fetch

  try {
    await assert.rejects(readRemote(new URL('http://influx.example.test')), (error: unknown) => {
      assert.ok(error instanceof ApplicationError)
      assert.equal(error.statusCode, 502)
      assert.match(error.message, /disconnected or timed out/)
      assert.doesNotMatch(error.message, /private transport detail/)

      return true
    })
  } finally {
    globalThis.fetch = savedFetch
  }
})

test('unexpected successful envelopes do not masquerade as empty readings', async () => {
  for (const body of ['<html>Wrong endpoint</html>', '{}']) {
    for (const queryLanguage of ['flux', 'influxql'] as const) {
      const client = new InfluxClient(async () => body)
      await assert.rejects(
        client.query(
          {
            ...source,
            queryLanguage
          },
          {
            query: queryLanguage === 'flux' ? 'from(bucket: "metrics")' : 'SHOW MEASUREMENTS',
            range: '1h'
          }
        ),
        /invalid response/
      )
    }
  }

  const empty = new InfluxClient(async () => '')
  assert.deepEqual(
    (
      await empty.query(
        {
          ...source,
          queryLanguage: 'flux'
        },
        {
          query: 'from(bucket: "metrics")',
          range: '1h'
        }
      )
    ).rows,
    []
  )
})

test('Flux options follow package/import declarations including aliased and commented imports', async () => {
  const scripts = [
    'import "math" // Sensor transformation\nfrom(bucket: v.defaultBucket)',
    'package main\n// Sensor utilities\nimport calc "math"\nimport "strings" // Labels\nfrom(bucket: v.defaultBucket)',
    'import "math"'
  ]

  for (const query of scripts) {
    let sent = ''
    const client = new InfluxClient(async (_url, input) => {
      sent = JSON.parse(String(input?.body)).query

      return ''
    })
    await client.query(
      {
        ...source,
        queryLanguage: 'flux'
      },
      {
        query,
        range: '1h'
      }
    )
    const option = sent.indexOf('option v =')
    assert.ok(option > sent.lastIndexOf('import '), sent)
    assert.ok(sent.includes('from(bucket: v.defaultBucket)') || query === 'import "math"')

    if (query.startsWith('package')) {
      assert.ok(sent.startsWith('package main'))
    }
  }
})
