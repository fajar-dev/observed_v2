import { test } from 'node:test'
import assert from 'node:assert/strict'
import { QueryRunner } from '../../app/features/queries/application/query-runner'
import { toTimeSeries } from '~~/app/features/queries/domain/time-series'
import { defaultPanelOptions } from '#shared/domain/panel'
import type { QueryRequest, QueryResponse } from '#shared/domain/query'

const request = (query: string): QueryRequest => ({
  dataSourceId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  query,
  range: '1h'
})
const response = (value: number): QueryResponse => ({
  columns: ['_time', '_value'],
  rows: [
    {
      _time: '2026-11-27T00:00:00Z',
      _value: value
    }
  ],
  duration: 1,
  truncated: false
})

test('partial query failure preserves query identity and aliases without changing response objects', async () => {
  const original = response(42)
  const runner = new QueryRunner(async (input) => {
    if (input.query === 'failed') {
      throw new Error('Source unavailable')
    }

    return original
  })
  const batch = await runner.run([request('failed'), request('valid')])
  assert.ok(batch)
  assert.deepEqual(batch.failures, ['Query A · Source unavailable'])
  assert.equal(batch.results[0]?.queryIndex, 1)
  assert.equal(batch.results[0]?.queryCount, 2)
  assert.equal('queryIndex' in original, false)
  const options = {
    ...defaultPanelOptions(),
    queryAliases: {
      0: 'Failed metric',
      1: 'Working metric'
    }
  }
  const series = toTimeSeries(batch.results, undefined, options)
  assert.equal(series[0]?.label, 'Working metric')
  assert.match(series[0]?.id ?? '', /^B ·/)
})

test('superseded and cancelled requests cannot overwrite the active query batch', async () => {
  let resolveOld!: (value: QueryResponse) => void
  let oldSignal: AbortSignal | undefined
  const runner = new QueryRunner(async (input, signal) => {
    if (input.query === 'old') {
      oldSignal = signal

      return new Promise<QueryResponse>((resolve) => {
        resolveOld = resolve
      })
    }

    return response(2)
  })
  const old = runner.run([request('old')])
  const current = await runner.run([request('new')])
  assert.equal(oldSignal?.aborted, true)
  assert.equal(current?.results[0]?.rows[0]?._value, 2)
  resolveOld(response(1))
  assert.equal(await old, undefined)
  const cancelled = runner.run([request('old')])
  runner.cancel()
  resolveOld(response(3))
  assert.equal(await cancelled, undefined)
  assert.deepEqual(await runner.run([]), {
    results: [],
    failures: []
  })
})

test('rolling refresh references stay attached to their original query and manual runs omit them', async () => {
  const seen: (string | undefined)[] = []
  const runner = new QueryRunner(async (_input, _signal, _progress, previous) => {
    seen.push(previous)

    return response(1)
  })
  await runner.run([request('a'), request('b')], undefined, [
    {
      ...response(1),
      queryIndex: 1,
      overview: {
        snapshotId: 'snapshot-b',
        complete: true,
        rowCount: 1,
        series: []
      }
    }
  ])
  assert.deepEqual(seen, [undefined, 'snapshot-b'])
  seen.length = 0
  await runner.run([request('a'), request('b')])
  assert.deepEqual(seen, [undefined, undefined])
})
