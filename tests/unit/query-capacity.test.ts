import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readQueryLimits } from '~~/server/bootstrap/query-limits'
import { defaultQueryLimits } from '#shared/config/query-limits'
import { InfluxClient } from '~~/server/features/queries/infrastructure/influx-client'
import { readRemote } from '~~/server/platform/http/remote-transport'
import { reduceValues } from '~~/app/features/queries/domain/time-series'
import { sampleChartSeries } from '~~/app/features/queries/utils/chart-sampling'
import type { DataSourceInput } from '#shared/domain/data-source'

const source: DataSourceInput = {
  name: 'Synthetic capacity test',
  url: 'http://influx.example.test',
  database: 'metrics',
  organization: '',
  queryLanguage: 'influxql'
}
const request = {
  query: 'SELECT value FROM metrics',
  range: '1h' as const
}
const influxBody = (count: number) =>
  JSON.stringify({
    results: [
      {
        series: [
          {
            name: 'metrics',
            columns: ['value'],
            values: Array.from({ length: count }, (_, index) => [index])
          }
        ]
      }
    ]
  })

test('query capacity defaults and environment bounds are explicit and invalid values fail closed', () => {
  assert.deepEqual(readQueryLimits({}), defaultQueryLimits)
  assert.deepEqual(
    readQueryLimits({
      OBSERVE_QUERY_MAX_ROWS: '250000',
      OBSERVE_QUERY_MAX_RESPONSE_MB: '128',
      OBSERVE_QUERY_TIMEOUT_SECONDS: '120'
    }),
    {
      rows: 250000,
      responseMiB: 128,
      timeoutSeconds: 120
    }
  )

  for (const [name, value] of [
    ['OBSERVE_QUERY_MAX_ROWS', '0'],
    ['OBSERVE_QUERY_MAX_ROWS', '250001'],
    ['OBSERVE_QUERY_MAX_ROWS', '3.5'],
    ['OBSERVE_QUERY_MAX_RESPONSE_MB', '129'],
    ['OBSERVE_QUERY_TIMEOUT_SECONDS', '121'],
    ['OBSERVE_QUERY_TIMEOUT_SECONDS', 'abc']
  ]) {
    assert.throws(() => readQueryLimits({ [name!]: value }), /Set OBSERVE_QUERY_/)
  }
})

test('raw queries beyond the old 5000-row limit remain complete and transport uses injected capacity', async () => {
  let applied
  const client = new InfluxClient(async (_url, _options, limits) => {
    applied = limits

    return influxBody(12000)
  })
  const result = await client.query(source, request)
  assert.equal(result.rows.length, 12000)
  assert.equal(result.truncated, false)
  assert.equal(result.rowLimit, 50000)
  assert.equal(result.rows.at(-1)?.value, 11999)
  assert.deepEqual(applied, {
    maxBytes: 32 * 1024 * 1024,
    timeoutMs: 30000
  })
})

test('both query languages distinguish an exact limit from truncation without falsifying values', async () => {
  for (const language of ['flux', 'influxql'] as const) {
    for (const count of [1000, 1001]) {
      const body =
        language === 'flux'
          ? '#datatype,string,long,double\n,result,table,_value\n'
          + Array.from({ length: count }, (_, index) => `,,0,${index}`).join('\n')
          : influxBody(count)
      const client = new InfluxClient(async () => body, {
        ...defaultQueryLimits,
        rows: 1000
      })
      const result = await client.query(
        {
          ...source,
          queryLanguage: language
        },
        {
          ...request,
          query: language === 'flux' ? 'from(bucket: "metrics")' : request.query
        }
      )
      assert.equal(result.rows.length, 1000)
      assert.equal(result.rowLimit, 1000)
      assert.equal(result.truncated, count > 1000)
      assert.equal(result.rows.at(-1)?.[language === 'flux' ? '_value' : 'value'], 999)
    }
  }
})

test('bounded rendering keeps endpoint and spike samples in chronological order and does not mutate original data', () => {
  const points = Array.from({ length: 50000 }, (_, index) => ({
    x: index,
    y: Math.sin(index)
  }))
  points[12345]!.y = 9999
  points[34567]!.y = -9999
  const original = [
    {
      label: 'Signal',
      points
    }
  ]
  const reduced = sampleChartSeries(original, 400, {
    min: 0,
    max: 49999
  })
  const values = reduced[0]!.points
  assert.ok(values.length <= 800)
  assert.deepEqual(values[0], points[0])
  assert.deepEqual(values.at(-1), points.at(-1))
  assert.ok(values.includes(points[12345]!))
  assert.ok(values.includes(points[34567]!))
  assert.ok(values.every((point, index) => index === 0 || values[index - 1]!.x <= point.x))
  assert.equal(original[0]!.points.length, 50000)
  assert.equal(
    sampleChartSeries(original, 0, {
      min: 0,
      max: 49999
    }),
    original
  )
})

test('remote query response byte guard still rejects oversized data with a configured budget', async () => {
  const saved = globalThis.fetch
  globalThis.fetch = (async () => new Response('x'.repeat(20))) as typeof fetch

  try {
    await assert.rejects(
      readRemote(
        new URL(source.url),
        {},
        {
          maxBytes: 10,
          timeoutMs: 1000
        }
      ),
      {
        code: 'REMOTE_RESPONSE_TOO_LARGE',
        statusCode: 502,
        message: /exceeded/
      }
    )
  } finally {
    globalThis.fetch = saved
  }
})

test('full-capacity metric reducers keep all raw samples without overflowing the argument stack', () => {
  const series = {
    label: 'Large metric',
    points: Array.from({ length: 250000 }, (_, index) => ({
      x: index,
      y: index
    }))
  }
  assert.equal(reduceValues(series, 'min'), 0)
  assert.equal(reduceValues(series, 'max'), 249999)
  assert.equal(reduceValues(series, 'count'), 250000)
  assert.equal(reduceValues(series, 'last'), 249999)
})
