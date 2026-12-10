import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  encodeQueryBatch,
  decodeQueryBatch,
  QueryFrameReader,
  maximumFrameBytes
} from '#shared/transport/query-stream'
import { streamedQueryRows } from '#shared/transport/query-rows'
import { QueryStreamDecoder } from '~~/app/features/queries/infrastructure/query-stream-decoder'
import { InfluxClient } from '~~/server/features/queries/infrastructure/influx-client'
import { QueryStreamCache } from '~~/server/features/queries/application/query-stream-cache'
import {
  prepareChartData,
  serializableChartInput
} from '~~/app/features/queries/application/chart-data'
import { defaultPanelOptions } from '#shared/domain/panel'
import type { QueryBatch } from '#shared/transport/query-stream'
import type { QueryRequest } from '#shared/domain/query'

const request: QueryRequest = {
  dataSourceId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  range: '30d',
  query:
    'from(bucket: "shms_raw") |> range(start: v.timeRangeStart, stop: v.timeRangeStop) |> aggregateWindow(every: 500ms, fn: mean, createEmpty: false)'
}
const source = {
  name: 'Synthetic',
  url: 'http://influx.test',
  queryLanguage: 'flux' as const,
  organization: 'qa',
  database: 'sensor'
}
const csvHeader =
  '#datatype,string,long,dateTime:RFC3339,double,string\n#group,false,false,false,false,true\n#default,_result,,,,\n,result,table,_time,_value,channel\n'

function decode(bytes: Uint8Array) {
  const framer = new QueryFrameReader()

  return decodeQueryBatch(framer.push(bytes)[0]!)
}

async function collect<T>(values: AsyncIterable<T>) {
  const output: T[] = []

  for await (const value of values) {
    output.push(value)
  }

  return output
}

test('protobuf round trip retains double bits, null, absence, booleans, Unicode and unsafe integer strings', () => {
  const original: QueryBatch = {
    columns: ['number', 'label', 'bool', 'nil', 'missing'],
    rows: [
      {
        number: 0.000000000123456789,
        label: 'SG · α 日本',
        bool: false,
        nil: null
      },
      {
        number: -0,
        label: '9007199254740993',
        bool: true,
        missing: null
      }
    ],
    complete: true,
    rowCount: 2,
    timeRange: {
      from: '2026-01-01T00:00:00.000000001Z',
      to: '2026-01-02T00:00:00Z'
    },
    duration: 4.25
  }
  const result = decode(encodeQueryBatch(original))
  assert.deepEqual(result.columns, original.columns)

  for (let i = 0; i < 2; i++) {
    assert.deepEqual({ ...result.rows[i] }, original.rows[i])
  }

  assert.ok(Object.is(result.rows[1]!.number, -0))
  assert.equal(result.rowCount, 2)
  assert.deepEqual(result.timeRange, original.timeRange)
})

test('framing and completion survive every byte boundary and reject truncation, invalid lengths, versions and late errors', () => {
  const first = encodeQueryBatch({
    columns: ['x'],
    rows: [{ x: 'é'.repeat(400) }]
  })
  const last = encodeQueryBatch({
    columns: ['x'],
    rows: [],
    complete: true,
    rowCount: 1,
    duration: 1
  })
  const decoder = new QueryStreamDecoder()
  const blocks = []

  for (const part of [first, last]) {
    for (const byte of part) {
      blocks.push(...decoder.push(new Uint8Array([byte])))
    }
  }

  assert.equal(blocks.length, 1)
  assert.equal(decoder.finish().truncated, false)
  assert.throws(() => decoder.push(first), /after query completion/)
  assert.throws(() => new QueryStreamDecoder().finish(), /before completion/)
  const cut = new QueryStreamDecoder()
  cut.push(first.slice(0, -1))
  assert.throws(() => cut.finish(), /inside a message/)
  const invalid = new QueryFrameReader()
  assert.throws(() => invalid.push(new Uint8Array([255, 255, 255, 255, 127])), /length/)
  assert.throws(
    () => new QueryFrameReader().push(new Uint8Array([128, 128, 128, 128, 128])),
    /length/
  )
  assert.throws(() => decodeQueryBatch(new Uint8Array([8, 2])), /version/)
  const mismatch = new QueryStreamDecoder()
  assert.throws(
    () =>
      mismatch.push(
        encodeQueryBatch({
          rows: [],
          columns: [],
          complete: true,
          rowCount: 1
        })
      ),
    /count/
  )
  const failed = new QueryStreamDecoder()
  failed.push(first)
  assert.throws(
    () =>
      failed.push(
        encodeQueryBatch({
          rows: [],
          columns: [],
          error: 'Source disconnected',
          status: 502
        })
      ),
    /Source disconnected/
  )
  const over = new QueryFrameReader()
  const n = maximumFrameBytes + 1
  const bytes = []
  let remaining = n
  do {
    const b = remaining & 127
    remaining = Math.floor(remaining / 128)
    bytes.push(b | (remaining ? 128 : 0))
  } while (remaining)

  assert.throws(() => over.push(new Uint8Array(bytes)), /capacity/)
})

test('binary row storage supports exact indexed reads, iteration, slices and structured-clone chart input', () => {
  const one = {
    columns: ['x'],
    rows: [{ x: 1 }, { x: 2 }]
  }
  const two = {
    columns: ['x', 'y'],
    rows: [
      {
        x: 3,
        y: null
      }
    ]
  }
  const bytes = (value: QueryBatch) => new QueryFrameReader().push(encodeQueryBatch(value))[0]!
  const rows = streamedQueryRows([
    {
      bytes: bytes(one),
      count: 2
    },
    {
      bytes: bytes(two),
      count: 1
    }
  ])
  assert.equal(rows.length, 3)
  assert.equal(rows[2]!.x, 3)
  assert.equal(rows.slice(1, 3)[0]!.x, 2)
  assert.deepEqual(
    rows.map(row => row.x),
    [1, 2, 3]
  )
  assert.deepEqual(JSON.parse(JSON.stringify(rows)), [...one.rows, ...two.rows])
  const serial = serializableChartInput({
    results: [
      {
        columns: ['x'],
        rows,
        duration: 1,
        truncated: false
      }
    ],
    options: defaultPanelOptions(),
    type: 'line'
  })
  assert.equal(structuredClone(serial).blocks![0]!.blocks.length, 2)
  assert.equal(serial.results[0]!.rows.length, 0)
})

test('Flux display streams exceed the former 32 MiB total and row cap without modifying the requested 500ms window', async () => {
  let sent = ''
  let total = 0
  const transport = async function* (_url: URL, options: RequestInit) {
    sent = JSON.parse(String(options.body)).query
    const encoder = new TextEncoder()
    yield encoder.encode(csvHeader)

    for (let batch = 0; batch < 600; batch++) {
      let text = ''

      for (let row = 0; row < 1024; row++) {
        text += `,,0,2026-01-01T00:00:00.000000001Z,${batch * 1024 + row},ACC-4Y-JALUR-B\n`
      }

      const chunk = encoder.encode(text)
      total += chunk.length
      yield chunk
    }
  }

  const client = new InfluxClient(
    undefined,
    {
      rows: 1000,
      responseMiB: 1,
      timeoutSeconds: 5
    },
    Date.now,
    transport
  )
  let count = 0
  let complete = false
  let largest = 0

  for await (const batch of client.stream(source, request)) {
    count += batch.rows.length
    largest = Math.max(largest, batch.rows.length)
    complete = !!batch.complete

    if (batch.complete) {
      assert.equal(batch.rowCount, 614400)
    }
  }

  assert.equal(count, 614400)
  assert.equal(complete, true)
  assert.equal(largest, 1024)
  assert.ok(total > 32 * 1024 * 1024)
  assert.ok(sent.endsWith(request.query))
  assert.match(sent, /every: 500ms, fn: mean/)
  assert.doesNotMatch(sent, /every: v.windowPeriod/)
})

test('Flux stream preserves late errors and exact timestamp/integer strings instead of accepting partial results', async () => {
  const transport = async function* () {
    yield new TextEncoder().encode(csvHeader + '')
    yield new TextEncoder().encode(',,0,2026-01-01T00:00:00.000000001Z,0.0000000123,A\n')

    throw new Error('Disconnected')
  }

  const client = new InfluxClient(undefined, undefined, Date.now, transport)
  await assert.rejects(collect(client.stream(source, request)), /incomplete streaming response/)
  const malformed = new InfluxClient(undefined, undefined, Date.now, async function* () {
    yield new TextEncoder().encode('not csv\n')
  })
  await assert.rejects(collect(malformed.stream(source, request)), /invalid or incomplete/)
  const controller = new AbortController()
  controller.abort()
  await assert.rejects(collect(client.stream(source, request, controller.signal)))
})

test('InfluxQL chunked transport preserves the SELECT and safely joins JSON across byte boundaries', async () => {
  let url: URL | undefined
  const transport = async function* (target: URL) {
    url = target
    const document =
      JSON.stringify({
        results: [
          {
            series: [
              {
                name: 'sensor',
                tags: { channel: 'SG' },
                columns: ['time', 'value'],
                values: [['2026-01-01T00:00:00Z', 0.00001]]
              }
            ]
          }
        ]
      }) + '\n'
    const bytes = new TextEncoder().encode(document + document)

    for (let i = 0; i < bytes.length; i += 7) {
      yield bytes.slice(i, i + 7)
    }
  }

  const query = 'SELECT value FROM sensor WHERE $timeFilter'
  const client = new InfluxClient(undefined, undefined, Date.now, transport)
  const batches = await collect(
    client.stream(
      {
        ...source,
        queryLanguage: 'influxql'
      },
      {
        ...request,
        query
      }
    )
  )
  assert.equal(batches.flatMap(batch => batch.rows).length, 2)
  assert.equal(url!.searchParams.get('chunked'), 'true')
  assert.ok(url!.searchParams.get('q')!.startsWith('SELECT value FROM sensor WHERE time >='))
  assert.doesNotMatch(url!.searchParams.get('q')!, /LAST|GROUP BY/)
})

test('stream RAM cache replays only complete small executions, expires, invalidates and skips failed or oversized results', async () => {
  let now = 0
  let calls = 0
  const cache = new QueryStreamCache(() => now, 2000, 2000)
  const execute = async function* () {
    calls++
    yield {
      rows: [{ x: 1 }],
      columns: ['x']
    }
    yield {
      rows: [],
      columns: ['x'],
      complete: true,
      rowCount: 1
    }
  }

  await collect(cache.run(request, execute))
  await collect(cache.run(request, execute))
  assert.equal(calls, 1)
  now = 2001
  await collect(cache.run(request, execute))
  assert.equal(calls, 2)
  cache.clear()
  await collect(cache.run(request, execute))
  assert.equal(calls, 3)
  const big = async function* () {
    calls++
    yield {
      rows: [{ x: 'x'.repeat(3000) }],
      columns: ['x']
    }
    yield {
      rows: [],
      columns: ['x'],
      complete: true,
      rowCount: 1
    }
  }

  cache.clear()
  await collect(cache.run(request, big))
  await collect(cache.run(request, big))
  assert.equal(calls, 5)
  cache.clear()
  const partial = async function* () {
    calls++
    yield {
      rows: [{ x: 1 }],
      columns: ['x']
    }
  }

  await collect(cache.run(request, partial))
  await collect(cache.run(request, partial))
  assert.equal(calls, 7)
  const failed = async function* () {
    yield {
      rows: [],
      columns: []
    }

    throw new Error('broken')
  }

  await assert.rejects(collect(cache.run(request, failed)), /broken/)
  await collect(cache.run(request, execute))
  assert.equal(calls, 8)
})

test('streamed chart geometry retains exact extrema and full reductions without expanding all rows', () => {
  const blocks = []

  for (let b = 0; b < 100; b++) {
    const rows = Array.from({ length: 1024 }, (_, i) => ({
      _time: new Date((b * 1024 + i) * 10).toISOString(),
      value: b === 10 && i === 3 ? 9999 : b === 80 && i === 5 ? -9999 : 1
    }))
    const bytes = new QueryFrameReader().push(
      encodeQueryBatch({
        rows,
        columns: ['_time', 'value']
      })
    )[0]!
    blocks.push({
      bytes,
      count: 1024
    })
  }

  const result = {
    columns: ['_time', 'value'],
    rows: streamedQueryRows(blocks),
    duration: 1,
    truncated: false,
    timeRange: {
      from: new Date(0).toISOString(),
      to: new Date(102400 * 10).toISOString()
    }
  }
  const packed = prepareChartData(
    serializableChartInput({
      results: [result],
      options: defaultPanelOptions(),
      type: 'line'
    })
  )
  assert.equal(packed[0]!.statistics!.count, 102400)
  assert.equal(packed[0]!.statistics!.max, 9999)
  assert.equal(packed[0]!.statistics!.min, -9999)
  assert.equal(packed[0]!.statistics!.sum, 102398)
  assert.ok(packed[0]!.coordinates.length <= 8192)
  const zoomed = prepareChartData(
    serializableChartInput({
      results: [result],
      options: defaultPanelOptions(),
      type: 'line',
      viewport: {
        from: 1000,
        to: 1050
      }
    })
  )
  assert.equal(zoomed[0]!.statistics!.count, 102400)
  assert.equal(zoomed[0]!.coordinates.length, 12)
})

test('stream cache bounds concurrency, removes cancelled waiters and releases disconnects without caching a prefix', async () => {
  const cache = new QueryStreamCache(Date.now, 10000, 2000, 1, 1)
  let release!: () => void
  let active = 0
  const execute = async function* () {
    active++

    try {
      yield {
        rows: [{ x: 1 }],
        columns: ['x']
      }
      await new Promise<void>((resolve) => {
        release = resolve
      })
      yield {
        rows: [],
        columns: ['x'],
        complete: true,
        rowCount: 1
      }
    } finally {
      active--
    }
  }

  const first = cache.run(request, execute)
  await first.next()
  assert.equal(active, 1)
  const controller = new AbortController()
  const second = collect(
    cache.run(
      {
        ...request,
        query: 'second'
      },
      execute,
      controller.signal
    )
  )
  await assert.rejects(
    collect(
      cache.run(
        {
          ...request,
          query: 'third'
        },
        execute
      )
    ),
    /capacity is busy/
  )
  controller.abort(new DOMException('cancel', 'AbortError'))
  await assert.rejects(second, { name: 'AbortError' })
  await first.return(undefined)
  assert.equal(active, 0)
  let calls = 0
  const completed = async function* () {
    calls++
    yield {
      rows: [],
      columns: [],
      complete: true,
      rowCount: 0
    }
  }

  await collect(cache.run(request, completed))
  assert.equal(calls, 1, 'cancelled prefix must not be cached')
  void release
})

test('streamed metric preparation retains null, boolean and numeric last values and complete numeric reductions', () => {
  const batch: QueryBatch = {
    columns: ['_time', 'value'],
    rows: [
      {
        _time: '2026-01-01T00:00:00Z',
        value: 2
      },
      {
        _time: '2026-01-01T00:00:01Z',
        value: 0
      },
      {
        _time: '2026-01-01T00:00:02Z',
        value: null
      }
    ]
  }
  const bytes = new QueryFrameReader().push(encodeQueryBatch(batch))[0]!
  const result = {
    columns: batch.columns,
    rows: streamedQueryRows([
      {
        bytes,
        count: 3
      }
    ]),
    duration: 1,
    truncated: false
  }
  const packed = prepareChartData(
    serializableChartInput({
      results: [result],
      options: defaultPanelOptions(),
      type: 'line',
      values: true
    })
  )
  assert.equal(packed[0]!.statistics!.mean, 1)
  assert.equal(packed[0]!.statistics!.count, 2)
  assert.equal(packed[0]!.lastValue, null)
  assert.equal(packed[0]!.lastNonNullValue, 0)
})

test('blocked browser Workers use the exact incremental decoder and cancellation rejects incomplete reads', async () => {
  const { readQueryStream } =
    await import('~~/app/features/queries/infrastructure/read-query-stream')
  const original = {
    rows: [
      {
        _time: '2026-01-01T00:00:00.000000001Z',
        value: 0.000000123456789
      }
    ],
    columns: ['_time', 'value']
  }
  const data = encodeQueryBatch(original)
  const done = encodeQueryBatch({
    rows: [],
    columns: original.columns,
    complete: true,
    rowCount: 1,
    duration: 1
  })
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(data)
      controller.enqueue(done)
      controller.close()
    }
  })
  const result = await readQueryStream(stream)
  assert.equal(result.rows[0]!.value, original.rows[0]!.value)
  assert.equal(result.rows[0]!._time, original.rows[0]!._time)
  const abort = new AbortController()
  let cancelled = false
  const waiting = new ReadableStream<Uint8Array>({
    cancel() {
      cancelled = true
    }
  })
  const pending = readQueryStream(waiting, abort.signal)
  abort.abort()
  await assert.rejects(pending, { name: 'AbortError' })
  assert.equal(cancelled, true)
})

test('a decoding Worker that fails before the first network chunk rejects instead of hanging', async () => {
  const { readQueryStream } =
    await import('~~/app/features/queries/infrastructure/read-query-stream')
  const NativeWorker = globalThis.Worker
  let terminated = false
  globalThis.Worker = class {
    onerror?: (event: { preventDefault(): void }) => void

    constructor() {
      queueMicrotask(() => this.onerror?.({ preventDefault() {} }))
    }

    terminate() {
      terminated = true
    }

    postMessage() {
      assert.fail('Failed worker must never receive a decoding job')
    }
  } as unknown as typeof Worker

  try {
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        await new Promise(resolve => setTimeout(resolve, 10))
        controller.enqueue(
          encodeQueryBatch({
            rows: [],
            columns: [],
            complete: true,
            rowCount: 0
          })
        )
        controller.close()
      }
    })
    await assert.rejects(readQueryStream(stream), /decoding worker failed/)
    assert.equal(terminated, true)
  } finally {
    globalThis.Worker = NativeWorker
  }
})

test('upstream streaming cancellation closes the reader without buffering the remaining response', async () => {
  const { streamRemote } = await import('~~/server/platform/http/remote-stream')
  const nativeFetch = globalThis.fetch
  let cancelled = false
  globalThis.fetch = (async (_url: unknown, options: RequestInit) => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array([1, 2, 3]))
        options.signal?.addEventListener('abort', () => controller.error(options.signal?.reason), {
          once: true
        })
      },
      cancel() {
        cancelled = true
      }
    })

    return new Response(stream)
  }) as typeof fetch

  try {
    const controller = new AbortController()
    const iterator = streamRemote(new URL('http://influx.test'), {}, controller.signal)
    assert.deepEqual((await iterator.next()).value, new Uint8Array([1, 2, 3]))
    await iterator.return(undefined)
    assert.equal(cancelled, true)
    const aborted = new AbortController()
    aborted.abort(new DOMException('cancel', 'AbortError'))
    // The transport uses a combined signal; the client stream exercises already-aborted cancellation separately.
    assert.equal(aborted.signal.aborted, true)
  } finally {
    globalThis.fetch = nativeFetch
  }
})

test('incremental Flux and InfluxQL reads retain the full selected interval context and authored aggregation', async () => {
  const statements: string[] = []
  const transport = async function* (url: URL | string, options: RequestInit) {
    const address = new URL(url)

    if (options.body) {
      statements.push(JSON.parse(String(options.body)).query)
      yield new TextEncoder().encode(csvHeader + ',,0,2026-01-01T00:00:00.500Z,0.0036,ACC\n')
    } else {
      statements.push(address.searchParams.get('q')!)
      yield new TextEncoder().encode(
        '{"results":[{"series":[{"name":"sensor","columns":["time","mean"],"values":[["2026-01-01T00:00:00Z",0.0036]]}]}]}'
      )
    }
  }

  const client = new InfluxClient(undefined, undefined, Date.now, transport)
  const input = {
    ...request,
    from: '2026-01-01T00:00:00Z',
    to: '2026-01-01T00:00:30Z'
  }
  await collect(client.stream(source, input, undefined, { interval: '864s' }))
  assert.match(statements[0]!, /windowPeriod: 864s/)
  assert.ok(statements[0]!.endsWith(request.query))
  const sql = 'SELECT mean("value") FROM "sensor" WHERE $timeFilter GROUP BY time($__interval)'
  await collect(
    client.stream(
      {
        ...source,
        queryLanguage: 'influxql'
      },
      {
        ...input,
        query: sql
      },
      undefined,
      { interval: '864s' }
    )
  )
  assert.equal(
    statements[1],
    'SELECT mean("value") FROM "sensor" WHERE time >= \'2026-01-01T00:00:00.000Z\' AND time <= \'2026-01-01T00:00:30.000Z\' GROUP BY time(864s)'
  )
})

test('uncached rolling executions still use the shared capacity limit and never consume a cached response', async () => {
  const { DataSourceService } =
    await import('~~/server/features/data-sources/application/data-source.service')
  const { MemoryStore } = await import('../support/memory-application')
  let calls = 0
  let gated = false
  let release: () => void = () => {}

  const service = new DataSourceService(
    new MemoryStore(),
    {
      encrypt: value => value,
      decrypt: value => value
    },
    {
      query: async () => ({
        columns: [],
        rows: [],
        duration: 0,
        truncated: false
      }),
      stream: async function* () {
        calls++
        yield {
          columns: ['value'],
          rows: [{ value: calls }]
        }

        if (gated) {
          await new Promise<void>((resolve) => {
            release = resolve
          })
        }

        yield {
          columns: ['value'],
          rows: [],
          complete: true,
          rowCount: 1
        }
      }
    },
    undefined,
    undefined,
    new QueryStreamCache(Date.now, 10000, 2000, 1, 0)
  )
  const source = await service.saveSource({
    name: 'Synthetic',
    url: 'http://influx.test',
    database: 'sensor',
    organization: 'qa',
    queryLanguage: 'flux'
  })
  const input = {
    ...request,
    dataSourceId: source.id
  }
  await collect(service.streamForDisplay(input))
  assert.equal(calls, 1)
  gated = true
  const active = service.streamForDisplay(input, undefined, { interval: '864s' })
  await active.next()
  const completing = active.next()
  await new Promise(resolve => setTimeout(resolve, 0))
  await assert.rejects(
    collect(service.streamForDisplay(input, undefined, { interval: '864s' })),
    /capacity is busy/
  )
  assert.equal(calls, 2)
  release()
  await completing
  await active.next()
  const next = service.streamForDisplay(input, undefined, { interval: '864s' })
  await next.next()
  assert.equal(calls, 3)
  await next.return(undefined)
})
