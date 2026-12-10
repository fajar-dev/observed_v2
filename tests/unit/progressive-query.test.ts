import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readdir, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { QueryOverviewBuilder } from '#shared/utils/query-overview'
import { encodeQueryBatch } from '#shared/transport/query-stream'
import { QueryStreamDecoder } from '~~/app/features/queries/infrastructure/query-stream-decoder'
import { DiskQueryResultStore } from '~~/server/features/queries/infrastructure/disk-query-result-store'
import { QueryPresentationService } from '~~/server/features/queries/application/query-presentation.service'
import { toValueSeries, reduceDisplayValue } from '~~/app/features/queries/domain/time-series'
import { prepareChartData } from '~~/app/features/queries/application/chart-data'
import { defaultPanelOptions } from '#shared/domain/panel'
import type { QueryBatch } from '#shared/transport/query-stream'

const input = {
  dataSourceId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  query: 'fixed every 500ms',
  range: '30d' as const
}
const range = {
  from: new Date(0).toISOString(),
  to: new Date(1000000).toISOString()
}
const batch = (offset = 0): QueryBatch => ({
  columns: ['_time', '_value', 'channel'],
  timeRange: range,
  rows: Array.from({ length: 1024 }, (_, i) => ({
    _time: new Date((offset + i) * 10).toISOString(),
    _value: offset + i === 1234 ? 9999 : offset + i === 5555 ? -9999 : 1,
    channel: 'SG'
  }))
})

test('progressive replacements preserve exact reductions and extremes while bounding display rows', () => {
  const builder = new QueryOverviewBuilder()
  const decoder = new QueryStreamDecoder()

  for (let n = 0; n < 30; n++) {
    builder.add(batch(n * 1024))
    const snapshot = builder.snapshot()
    decoder.push(encodeQueryBatch(snapshot))
    assert.equal(decoder.preview()!.overview!.rowCount, (n + 1) * 1024)
    assert.ok(snapshot.rows.length <= 2050)
  }

  const result = builder.snapshot(true, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')
  decoder.push(encodeQueryBatch(result))
  const meta = decoder.finish()
  assert.equal(meta.overview!.rowCount, 30720)
  assert.equal(meta.overview!.complete, true)
  const response = {
    rows: result.rows,
    columns: result.columns,
    overview: result.overview,
    duration: 1,
    truncated: false,
    timeRange: range
  }
  const series = toValueSeries([response], defaultPanelOptions())[0]!
  assert.equal(reduceDisplayValue(series, 'count'), 30720)
  assert.equal(reduceDisplayValue(series, 'max'), 9999)
  assert.equal(reduceDisplayValue(series, 'min'), -9999)
  const prepared = prepareChartData({
    results: [response],
    options: defaultPanelOptions(),
    type: 'line'
  })
  assert.equal(prepared[0]!.statistics!.count, 30720)
  assert.equal(prepared[0]!.statistics!.sum, 30718)
})

test('disk snapshots are complete-only, owner-scoped, exact, paged across blocks, expired and removed on close', async () => {
  const root = await mkdtemp(join(tmpdir(), 'observed-result-test-'))
  let now = 0
  const store = new DiskQueryResultStore(root, 1024 * 1024, 1024 * 1024, 1000, () => now)

  try {
    const handle = await store.create('a')
    await store.append(handle.id, batch())
    await store.append(handle.id, batch(1024))
    await assert.rejects(store.read(handle.id, 'a', 0, 100), /expired/)
    await store.append(handle.id, {
      rows: [],
      columns: batch().columns,
      complete: true,
      rowCount: 2048,
      duration: 7,
      timeRange: range
    })
    await store.complete(handle.id)
    const page = await store.read(handle.id, 'a', 1020, 10)
    assert.equal(page.rows.length, 10)
    assert.equal(page.rows[4]!._time, new Date(10240).toISOString())
    await assert.rejects(store.read(handle.id, 'b', 0, 100), /expired/)
    const directory = join(root, (await readdir(root))[0]!)
    assert.equal((await stat(directory)).mode & 0o077, 0)
    assert.equal((await stat(join(directory, handle.id))).mode & 0o077, 0)
    now = 1001
    await assert.rejects(store.read(handle.id, 'a', 0, 1), /expired/)
  } finally {
    await store.close()
    assert.deepEqual(await readdir(root), [])
    await rm(root, {
      recursive: true,
      force: true
    })
  }
})

test('presentation streams emit before completion, retain full results for inspector, viewport and CSV without requerying', async () => {
  const root = await mkdtemp(join(tmpdir(), 'observed-presentation-test-'))
  const store = new DiskQueryResultStore(root)
  let calls = 0
  let now = 1000
  const service = new QueryPresentationService(
    store,
    async function* () {
      calls++
      yield batch()
      yield batch(1024)
      yield {
        rows: [],
        columns: batch().columns,
        complete: true,
        rowCount: 2048,
        duration: 10,
        timeRange: range
      }
    },
    () => (now += 600)
  )

  try {
    const stream = service.stream('a', input)
    const first = await stream.next()
    assert.equal(first.value!.overview!.complete, false)
    assert.equal(first.value!.overview!.rowCount, 1024)
    let final: QueryBatch | undefined

    for await (const value of stream) {
      final = value
    }

    const id = final!.overview!.snapshotId!
    assert.equal(final!.overview!.complete, true)
    const page = await service.page('a', id, 11, 100)
    assert.equal(page.rows.length, 100)
    assert.equal(page.pagination.total, 2048)
    const zoom = await service.viewport('a', id, 10000, 11000)
    assert.equal(zoom.overview!.series[0]!.statistics.count, 2048)
    let csv = ''

    for await (const chunk of service.csv('a', id)) {
      csv += chunk
    }

    assert.equal(csv.split('\r\n').filter(Boolean).length, 2049)
    assert.equal(calls, 1)
  } finally {
    await store.close()
    await rm(root, {
      recursive: true,
      force: true
    })
  }
})

test('cancelled and failed query streams leave no accessible partial snapshot', async () => {
  const root = await mkdtemp(join(tmpdir(), 'observed-cancel-test-'))
  const store = new DiskQueryResultStore(root)

  try {
    const service = new QueryPresentationService(store, async function* () {
      yield batch()

      throw new Error('Source failed')
    })
    const stream = service.stream('a', input)
    await stream.next()
    await assert.rejects(stream.next(), /Source failed/)
    const folders = await readdir(root)
    assert.deepEqual(await readdir(join(root, folders[0]!)), [])
    const other = new QueryPresentationService(store, async function* () {
      yield batch()
      yield batch(1024)
    })
    const cancelled = other.stream('a', input)
    await cancelled.next()
    await cancelled.return(undefined)
    assert.deepEqual(await readdir(join(root, folders[0]!)), [])
  } finally {
    await store.close()
    await rm(root, {
      recursive: true,
      force: true
    })
  }
})

test('snapshot quotas fail explicitly and evict completed files instead of retaining unbounded results', async () => {
  const root = await mkdtemp(join(tmpdir(), 'observed-quota-test-'))
  const sample = batch()
  const size = encodeQueryBatch(sample).length
  const store = new DiskQueryResultStore(root, size * 2 + 1000, size + 1000)
  const create = async () => {
    const { id } = await store.create('a')
    await store.append(id, sample)
    await store.append(id, {
      rows: [],
      columns: sample.columns,
      complete: true,
      rowCount: sample.rows.length
    })
    await store.complete(id)

    return id
  }

  try {
    const first = await create()
    await create()
    await create()
    await assert.rejects(store.read(first, 'a', 0, 1), /expired/)
    const { id } = await store.create('a')
    await store.append(id, sample)
    await assert.rejects(store.append(id, sample), /storage capacity/)
    await store.discard(id)
  } finally {
    await store.close()
    await rm(root, {
      recursive: true,
      force: true
    })
  }
})

test('rejected block summaries do not reserve storage capacity for discarded files', async () => {
  const root = await mkdtemp(join(tmpdir(), 'observed-summary-failure-'))
  const sample = batch()
  const capacity = encodeQueryBatch(sample).length * 2 + 1000
  const store = new DiskQueryResultStore(root, capacity, capacity * 2)

  try {
    const failed = await store.create('a')
    await assert.rejects(
      store.append(failed.id, {
        columns: sample.columns,
        rows: Array.from({ length: 513 }, (_, index) => ({
          _time: range.from,
          _value: index,
          channel: 'SG-' + index
        }))
      }),
      /512 sensor series/
    )
    await store.discard(failed.id)
    const result = await store.create('a')
    await store.append(result.id, sample)
    await store.append(result.id, sample)
    await store.append(result.id, {
      columns: sample.columns,
      rows: [],
      rowCount: 2048,
      complete: true
    })
    await store.complete(result.id)
    assert.equal((await store.read(result.id, 'a', 0, 1)).rowCount, 2048)
  } finally {
    await store.close()
    await rm(root, {
      recursive: true,
      force: true
    })
  }
})

test('rolling fallback handles only cache expiry and never hides a provider conflict with a second query', async () => {
  const { ApplicationError } = await import('~~/server/domain/application-error')
  const root = await mkdtemp(join(tmpdir(), 'observed-provider-conflict-'))
  const store = new DiskQueryResultStore(root)
  let now = 1000000
  let calls = 0
  const service = new QueryPresentationService(
    store,
    async function* () {
      calls++

      if (calls > 1) {
        throw new ApplicationError({
          statusCode: 409,
          statusMessage: 'Synthetic provider conflict'
        })
      }

      yield batch()
      yield {
        rows: [],
        columns: batch().columns,
        complete: true,
        rowCount: 1024
      }
    },
    () => now,
    async () => ({
      intervalMs: 0,
      aggregated: false
    })
  )

  try {
    let id = ''

    for await (const value of service.stream('a', input)) {
      id = value.overview?.snapshotId ?? id
    }

    now += 1000
    await assert.rejects(
      service.stream('a', input, undefined, id).next(),
      /Synthetic provider conflict/
    )
    assert.equal(calls, 2)
    assert.equal((await service.page('a', id, 1, 1)).pagination.total, 1024)
  } finally {
    await service.close()
    await rm(root, {
      recursive: true,
      force: true
    })
  }
})
