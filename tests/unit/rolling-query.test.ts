import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ranges } from '#shared/domain/query'
import type { QueryRequest } from '#shared/domain/query'
import type { QueryBatch } from '#shared/transport/query-stream'
import { rollingPolicy } from '~~/server/features/queries/domain/rolling-query'
import { QueryPresentationService } from '~~/server/features/queries/application/query-presentation.service'
import { DiskQueryResultStore } from '~~/server/features/queries/infrastructure/disk-query-result-store'
import { queryWindow } from '#shared/utils/query-interpolation'
import { QueryOverviewBuilder } from '#shared/utils/query-overview'
import { defaultPanelOptions } from '#shared/domain/panel'
import { prepareChartData } from '~~/app/features/queries/application/chart-data'

const base: QueryRequest = {
  dataSourceId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  range: '5m',
  query:
    'from(bucket: "sensors") |> range(start: v.timeRangeStart, stop: v.timeRangeStop) |> filter(fn: (r) => r._field == "value")'
}
const aggregated = (interval: number) =>
  base.query
  + ` |> aggregateWindow(every: ${interval}ms, fn: mean, createEmpty: false) |> keep(columns: ["_time", "_value", "channel"])`
const complete = async (stream: AsyncIterable<QueryBatch>) => {
  let result: QueryBatch | undefined

  for await (const value of stream) {
    result = value
  }

  assert.equal(result?.complete, true)

  return result!
}

const iso = (n: number) => new Date(n).toISOString()

/** Deterministic aggregate values change at both partial window boundaries. */
function readings(from: number, to: number, interval: number, windowEnd = true) {
  const rows: QueryBatch['rows'] = []

  for (let at = Math.floor(from / interval) * interval; at < to; at += interval) {
    const left = Math.max(from, at)
    const right = Math.min(to, at + interval)

    for (const channel of ['SG-1', 'SG-2']) {
      rows.push({
        _time: iso(windowEnd ? right : at),
        channel,
        _value: (left + right) / 2000 + (channel === 'SG-2' ? 20 : 0)
      })
    }
  }

  return rows
}

function executor(
  interval: number,
  calls: {
    input: QueryRequest
    interval?: string
  }[],
  windowEnd = true
) {
  return async function* (
    input: QueryRequest,
    signal?: AbortSignal,
    context?: { interval: string }
  ) {
    signal?.throwIfAborted()
    calls.push({
      input,
      interval: context?.interval
    })
    const window = queryWindow(input)
    const rows = readings(
      Date.parse(window.start),
      Date.parse(window.stop) + (windowEnd ? 0 : 1),
      interval,
      windowEnd
    )

    for (let i = 0; i < rows.length; i += 16) {
      yield {
        columns: ['_time', '_value', 'channel'],
        rows: rows.slice(i, i + 16),
        timeRange: {
          from: window.start,
          to: window.stop
        }
      }
    }

    yield {
      columns: ['_time', '_value', 'channel'],
      rows: [],
      rowCount: rows.length,
      complete: true,
      duration: 1
    }
  }
}

const sorted = (rows: QueryBatch['rows']) =>
  rows
    .map(row => ({ ...row }))
    .toSorted(
      (a, b) =>
        String(a._time).localeCompare(String(b._time))
        || String(a.channel).localeCompare(String(b.channel))
    )

for (const range of ranges) {
  test(`rolling ${range.value} reuses interior blocks and exactly repairs partial aggregates without changing the query`, async () => {
    const root = await mkdtemp(join(tmpdir(), 'observed-rolling-test-'))
    const store = new DiskQueryResultStore(root)
    const interval = range.seconds * 10
    const input = {
      ...base,
      range: range.value,
      query: aggregated(interval)
    }
    let now = Date.UTC(2026, 0, 2) + interval / 3
    const calls: {
      input: QueryRequest
      interval?: string
    }[] = []
    const service = new QueryPresentationService(
      store,
      executor(interval, calls),
      () => now,
      async value => rollingPolicy(value, 'flux')
    )

    try {
      let result = await complete(service.stream('owner', input))

      for (let tick = 0; tick < 3; tick++) {
        now += Math.min(5000, interval / 4)
        const before = calls.length
        const old = result.overview!.snapshotId!
        result = await complete(service.stream('owner', input, undefined, old))
        assert.equal(result.overview!.rolling!.mode, 'incremental')
        assert.ok(
          calls
            .slice(before)
            .every(
              call =>
                Date.parse(call.input.to!) - Date.parse(call.input.from!)
                < (range.seconds * 1000) / 2
            )
        )
        assert.ok(
          calls.every(
            call =>
              call.input.query === input.query && call.interval === queryWindow(input, now).interval
          )
        )
        const page = await service.page('owner', result.overview!.snapshotId!, 1, 1000)
        const expected = readings(now - range.seconds * 1000, now, interval)
        assert.deepEqual(sorted(page.rows), sorted(expected))
        const builder = new QueryOverviewBuilder()
        builder.add({
          rows: expected,
          columns: page.columns
        })
        const stats = builder.snapshot().overview!.series

        for (const series of result.overview!.series) {
          const expectedStats = stats.find(item => item.key === series.key)!.statistics
          assert.equal(series.statistics.count, expectedStats.count)
          assert.equal(series.statistics.min, expectedStats.min)
          assert.equal(series.statistics.max, expectedStats.max)
          assert.equal(series.statistics.last, expectedStats.last)
          assert.ok(Math.abs(series.statistics.mean - expectedStats.mean) < 0.001)
        }

        // Retiring an ancestor must not unlink immutable blocks used by the successor.
        await store.discard(old)
        assert.equal(
          (await service.page('owner', result.overview!.snapshotId!, 1, 1000)).pagination.total,
          expected.length
        )
      }
    } finally {
      await store.close()
      assert.deepEqual(await readdir(root), [])
      await rm(root, {
        recursive: true,
        force: true
      })
    }
  })
}

test('incremental eligibility rejects stateful, hidden-time, custom-window and range-dependent expressions', () => {
  assert.equal(rollingPolicy(base, 'flux')?.aggregated, false)
  assert.equal(
    rollingPolicy(
      {
        ...base,
        query: aggregated(500)
      },
      'flux'
    )?.intervalMs,
    500
  )

  for (const suffix of [
    ' |> derivative(unit: 1s)',
    ' |> cumulativeSum()',
    ' |> difference()',
    ' |> limit(n: 10)',
    ' |> movingAverage(n: 5)',
    ' |> aggregateWindow(every: 1h, fn: mean, createEmpty: true)',
    ' |> aggregateWindow(every: 1h, fn: mean, createEmpty: false, offset: 5m)',
    ' |> filter(fn: (r) => r._time > v.timeRangeStart)',
    ' |> keep(columns: ["_value"])',
    ' |> drop(columns: ["_time"])',
    ' |> map(fn: (r) => ({r with _value: now()}))'
  ]) {
    assert.equal(
      rollingPolicy(
        {
          ...base,
          query: base.query + suffix
        },
        'flux'
      ),
      undefined,
      suffix
    )
  }

  assert.equal(
    rollingPolicy(
      {
        ...base,
        query: base.query.replace('v.timeRangeStart', '-6h')
      },
      'flux'
    ),
    undefined
  )
  assert.equal(
    rollingPolicy(
      {
        ...base,
        query: aggregated(500).replace('500ms', 'v.windowPeriod')
      },
      'flux'
    )?.intervalMs,
    1000
  )
  assert.equal(
    rollingPolicy(
      {
        ...base,
        query: 'SELECT mean("value") FROM "sensor" WHERE $timeFilter GROUP BY time(500ms)'
      },
      'influxql'
    )?.intervalMs,
    500
  )
  assert.equal(
    rollingPolicy(
      {
        ...base,
        query: 'SELECT derivative("value") FROM "sensor" WHERE $timeFilter GROUP BY time(500ms)'
      },
      'influxql'
    ),
    undefined
  )
})

test('InfluxQL start timestamps retain the exact partial first window and replace the entire tail', async () => {
  const root = await mkdtemp(join(tmpdir(), 'observed-rolling-sql-'))
  const store = new DiskQueryResultStore(root)
  let now = 1000000
  const calls: { input: QueryRequest }[] = []
  const input = {
    ...base,
    query: 'SELECT mean("value") FROM "sensor" WHERE $timeFilter GROUP BY time(500ms)'
  }
  const service = new QueryPresentationService(
    store,
    executor(500, calls, false),
    () => now,
    async value => rollingPolicy(value, 'influxql')
  )

  try {
    const first = await complete(service.stream('a', input))
    now += 777
    const next = await complete(service.stream('a', input, undefined, first.overview!.snapshotId))
    const page = await service.page('a', next.overview!.snapshotId!, 1, 2000)
    assert.equal(next.overview!.rolling!.mode, 'incremental')
    assert.deepEqual(sorted(page.rows), sorted(readings(now - 300000, now + 1, 500, false)))
  } finally {
    await service.close()
    await rm(root, {
      recursive: true,
      force: true
    })
  }
})

test('expired caches, changed owners/queries/sources/variables, manual refresh, absolute ranges and periodic reconciliation bootstrap safely', async () => {
  const root = await mkdtemp(join(tmpdir(), 'observed-rolling-reset-'))
  let now = 1000000
  const store = new DiskQueryResultStore(root, undefined, undefined, 60000, () => now)
  const calls: { input: QueryRequest }[] = []
  let version = '1'
  const input = {
    ...base,
    query: aggregated(500)
  }
  const service = new QueryPresentationService(
    store,
    executor(30000000, calls),
    () => now,
    async value => ({
      ...rollingPolicy(value, 'flux')!,
      version
    })
  )

  try {
    const first = await complete(service.stream('a', input))
    const id = first.overview!.snapshotId!
    const full = async (owner: string, value: QueryRequest, previous: string | undefined = id) => {
      now += 1000
      assert.equal(
        (await complete(service.stream(owner, value, undefined, previous))).overview!.rolling!.mode,
        'full'
      )
    }

    await full('b', input)
    await full('a', {
      ...input,
      query: input.query + ' '
    })
    await full('a', {
      ...input,
      dataSourceId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
    })
    await full('a', {
      ...input,
      variables: { channel: 'SG-2' }
    })
    await full('a', {
      ...input,
      from: iso(700000),
      to: iso(1000000)
    })
    assert.equal((await complete(service.stream('a', input))).overview!.rolling!.mode, 'full')
    version = '2'
    await full('a', input)
    version = '1'
    now += 61000
    await full('a', input)
    const fresh = await complete(
      service.stream('a', {
        ...input,
        range: '30d'
      })
    )
    now += 600001
    await full(
      'a',
      {
        ...input,
        range: '30d'
      },
      fresh.overview!.snapshotId
    )
  } finally {
    await service.close()
    await rm(root, {
      recursive: true,
      force: true
    })
  }
})

test('raw rolling windows append new readings, replace overlapping corrections, prune expired rows, and preserve the last successful snapshot on failure', async () => {
  const root = await mkdtemp(join(tmpdir(), 'observed-rolling-raw-'))
  const store = new DiskQueryResultStore(root)
  let now = 1000000
  let fail = false
  let correctedAt = 0
  const execute = async function* (input: QueryRequest) {
    if (fail) {
      throw new Error('Synthetic source unavailable')
    }

    const window = queryWindow(input)
    const rows = []

    for (
      let at = Math.ceil(Date.parse(window.start) / 1000) * 1000;
      at < Date.parse(window.stop);
      at += 1000
    ) {
      rows.push({
        _time: iso(at),
        _value: at === correctedAt ? 9999 : at / 1000
      })
    }

    for (let offset = 0; offset < rows.length; offset += 16) {
      yield {
        rows: rows.slice(offset, offset + 16),
        columns: ['_time', '_value']
      }
    }

    yield {
      rows: [],
      columns: ['_time', '_value'],
      complete: true,
      rowCount: rows.length
    }
  }

  const service = new QueryPresentationService(
    store,
    execute,
    () => now,
    async input => rollingPolicy(input, 'flux')
  )

  try {
    const first = await complete(service.stream('a', base))
    now += 5500
    correctedAt = 998000
    const next = await complete(service.stream('a', base, undefined, first.overview!.snapshotId))
    assert.equal(next.overview!.rolling!.mode, 'incremental')
    const page = await service.page('a', next.overview!.snapshotId!, 1, 1000)
    assert.equal(page.rows.length, 300)
    assert.ok(page.rows.every(row => Date.parse(String(row._time)) >= now - 300000))
    assert.ok(page.rows.some(row => row._value === 9999))
    assert.equal(new Set(page.rows.map(row => row._time)).size, page.rows.length)
    fail = true
    now += 5000
    await assert.rejects(
      complete(service.stream('a', base, undefined, next.overview!.snapshotId)),
      /unavailable/
    )
    assert.equal(
      (await service.page('a', next.overview!.snapshotId!, 1, 1000)).pagination.total,
      300
    )
    const controller = new AbortController()
    controller.abort()
    await assert.rejects(
      complete(service.stream('a', base, controller.signal, next.overview!.snapshotId))
    )
  } finally {
    await service.close()
    await rm(root, {
      recursive: true,
      force: true
    })
  }
})

test('rolling shared blocks survive snapshot-count eviction across a long-running refresh chain', async () => {
  const root = await mkdtemp(join(tmpdir(), 'observed-rolling-evict-'))
  const store = new DiskQueryResultStore(root)
  let now = 1000000
  const calls: { input: QueryRequest }[] = []
  const input = {
    ...base,
    query: aggregated(500)
  }
  const service = new QueryPresentationService(
    store,
    executor(500, calls),
    () => now,
    async value => rollingPolicy(value, 'flux')
  )

  try {
    let result = await complete(service.stream('a', input))
    const first = result.overview!.snapshotId!

    for (let tick = 0; tick < 70; tick++) {
      now += 1000
      result = await complete(service.stream('a', input, undefined, result.overview!.snapshotId))
    }

    await assert.rejects(service.page('a', first, 1, 1), /expired/)
    const page = await service.page('a', result.overview!.snapshotId!, 1, 2000)
    assert.deepEqual(sorted(page.rows), sorted(readings(now - 300000, now, 500)))
  } finally {
    await service.close()
    assert.deepEqual(await readdir(root), [])
    await rm(root, {
      recursive: true,
      force: true
    })
  }
})

for (const range of ['5m', '6h', '30d'] as const) {
  test(`rolling and manual ${range} refresh select identical waveform points for the same window`, async () => {
    const root = await mkdtemp(join(tmpdir(), 'observed-rolling-waveform-'))
    const store = new DiskQueryResultStore(root)
    const duration = ranges.find(item => item.value === range)!.seconds * 1000
    const step = duration / 50000
    let now = Date.UTC(2026, 0, 2) + 123
    let summaries = 0
    let originals = 0
    const retain = store.retain.bind(store)
    store.retain = async function* (...args) {
      for await (const batch of retain(...args)) {
        if (batch.overview) {
          summaries++
        } else {
          originals++
        }

        yield batch
      }
    }

    const execute = async function* (input: QueryRequest) {
      const from = Date.parse(input.from!)
      const to = Date.parse(input.to!)
      const rows: QueryBatch['rows'] = []

      // Flat plateaus, irregular peaks and several oscillations inside each storage block.
      for (let at = Math.ceil(from / step); at * step < to; at++) {
        const time = iso(Math.round(at * step))

        if (Date.parse(time) < from || Date.parse(time) >= to) {
          continue
        }

        for (const channel of ['SG', 'ACC']) {
          rows.push({
            _time: time,
            channel,
            _value:
              at % 107 === 0
                ? 80
                : at % 79 === 0
                  ? -50
                  : at % 31 < 10
                    ? 0
                    : Math.sin(at * 0.21) * 5 + Math.cos(at * 0.77)
          })
        }
      }

      for (let index = 0; index < rows.length; index += 64) {
        yield {
          columns: ['_time', '_value', 'channel'],
          rows: rows.slice(index, index + 64)
        }
      }

      yield {
        columns: ['_time', '_value', 'channel'],
        rows: [],
        complete: true,
        rowCount: rows.length
      }
    }

    const service = new QueryPresentationService(
      store,
      execute,
      () => now,
      async input => rollingPolicy(input, 'flux')
    )
    const input = {
      ...base,
      range
    }

    try {
      let rolling = await complete(service.stream('a', input))

      for (let tick = 0; tick < 3; tick++) {
        now += Math.ceil(step * (tick + 1)) + 5000
        rolling = await complete(
          service.stream('a', input, undefined, rolling.overview!.snapshotId)
        )
        assert.equal(rolling.overview!.rolling!.mode, 'incremental')
        const manual = await complete(service.stream('a', input))
        assert.deepEqual(
          sorted(rolling.rows),
          sorted(manual.rows),
          'Cached blocks must preserve the same first/min/max/last sample in each drawing bucket'
        )
        assert.equal(rolling.overview!.rowCount, manual.overview!.rowCount)
        const geometry = (batch: QueryBatch) =>
          prepareChartData({
            type: 'line',
            options: defaultPanelOptions(),
            results: [
              {
                ...batch,
                duration: 0,
                truncated: false
              }
            ]
          })
            .map(series => ({
              id: series.id,
              coordinates: [...series.coordinates]
            }))
            .sort((a, b) => String(a.id).localeCompare(String(b.id)))
        assert.deepEqual(
          geometry(rolling),
          geometry(manual),
          'The chart Worker must receive the same waveform coordinates'
        )
      }

      assert.ok(
        summaries > 0,
        'Interior blocks inside a drawing bucket should reuse their summaries'
      )
      assert.ok(originals > 0, 'Blocks crossing drawing buckets must read their original points')
    } finally {
      await service.close()
      await rm(root, {
        recursive: true,
        force: true
      })
    }
  })
}
