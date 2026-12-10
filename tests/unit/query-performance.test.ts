import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defaultPanelOptions } from '#shared/domain/panel'
import type { QueryRequest, QueryResponse } from '#shared/domain/query'
import { prepareChartData, unpackChartData } from '~~/app/features/queries/application/chart-data'
import { reduceValues } from '~~/app/features/queries/domain/time-series'
import { QueryScheduler } from '~~/app/features/queries/application/query-scheduler'
import { DisplayQueryCoordinator } from '~~/server/features/queries/application/display-query-coordinator'
import { canvasChartOptions } from '~~/app/features/queries/utils/canvas-chart-options'
import { acceptsGzip, sendQueryResponse } from '~~/server/http/query-response'
import { createApp, defineEventHandler, toWebHandler } from 'h3'
import { gunzipSync } from 'node:zlib'

const input: QueryRequest = {
  dataSourceId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  query: 'read',
  range: '1h'
}
const response = (value = 1): QueryResponse => ({
  columns: ['value'],
  rows: [{ value }],
  duration: 1,
  truncated: false
})
const theme = {
  text: '#111111',
  grid: '#dddddd',
  background: '#ffffff'
}

test('worker geometry preserves extremes and original statistics across transferred Float64 buffers', () => {
  const rows = Array.from({ length: 50000 }, (_, index) => ({
    _time: new Date(index * 10).toISOString(),
    value: index === 12345 ? 9999 : index === 34567 ? -9999 : 1
  }))
  const original: QueryResponse = {
    ...response(),
    columns: ['_time', 'value'],
    rows
  }
  const packed = prepareChartData({
    results: [original],
    options: defaultPanelOptions(),
    type: 'line'
  })
  const transferred = structuredClone(packed, {
    transfer: packed.map(item => item.coordinates.buffer)
  })
  assert.equal(packed[0]!.coordinates.byteLength, 0)
  const series = unpackChartData(transferred)
  assert.ok(series[0]!.points.length < 3000)
  assert.equal(reduceValues(series[0]!, 'max'), 9999)
  assert.equal(reduceValues(series[0]!, 'min'), -9999)
  assert.equal(reduceValues(series[0]!, 'count'), 50000)
  assert.equal(reduceValues(series[0]!, 'sum'), 49998)
  assert.equal(rows.length, 50000)
  assert.equal(rows[12345]!.value, 9999)
  assert.ok(series[0]!.points.some(point => point.y === -9999))
})

test('canvas options retain steps, dual-axis signed stacks, exact time bounds and explicit limits', () => {
  const series = [
    {
      label: 'Strain',
      field: 'strain',
      points: [
        {
          x: 0,
          y: -5
        },
        {
          x: 1000,
          y: 10
        }
      ]
    },
    {
      label: 'Temperature',
      field: 'temperature',
      points: [
        {
          x: 0,
          y: 28
        }
      ]
    }
  ]
  const options = {
    ...defaultPanelOptions(),
    rightAxisFields: ['temperature'],
    stacking: 'normal' as const,
    lineInterpolation: 'stepBefore' as const,
    min: -10,
    max: 20
  }
  const before = canvasChartOptions(
    series,
    'area',
    options,
    true,
    undefined,
    {
      width: 600,
      height: 250
    },
    ['#111111', '#222222'],
    theme
  )
  const marks = before.series as {
    step: string
    yAxisIndex: number
    stack: string
    clip: boolean
  }[]
  assert.equal(marks[0]!.step, 'start')
  assert.equal(marks[1]!.yAxisIndex, 1)
  assert.notEqual(marks[0]!.stack, marks[1]!.stack)
  assert.equal(marks[0]!.clip, true)
  assert.equal(
    (
      before.yAxis as {
        min: number
        max: number
      }[]
    )[0]!.min,
    -10
  )
  assert.equal(
    (
      before.yAxis as {
        min: number
        max: number
      }[]
    )[0]!.max,
    20
  )
  assert.equal((before.xAxis as { min: number }).min, 0)
  const after = canvasChartOptions(
    series,
    'line',
    {
      ...options,
      lineInterpolation: 'stepAfter'
    },
    true,
    undefined,
    {
      width: 600,
      height: 250
    },
    [],
    theme
  )
  assert.equal((after.series as { step: string }[])[0]!.step, 'end')
})

test('display cache deduplicates requests, expires, ignores failures and truncated results, and invalidates active generations', async () => {
  let now = 0
  let calls = 0
  const coordinator = new DisplayQueryCoordinator(() => now)
  const execute = async () => {
    calls++

    return response(calls)
  }

  const [a, b] = await Promise.all([
    coordinator.run(input, execute),
    coordinator.run(input, execute)
  ])
  assert.equal(calls, 1)
  assert.equal(a, b)
  now = 2001
  await coordinator.run(input, execute)
  assert.equal(calls, 2)
  coordinator.clear()
  await assert.rejects(
    coordinator.run(input, async () => {
      throw new Error('offline')
    })
  )
  await coordinator.run(input, execute)
  assert.equal(calls, 3)
  coordinator.clear()
  await coordinator.run(input, async () => ({
    ...response(),
    truncated: true
  }))
  await coordinator.run(input, execute)
  assert.equal(calls, 4)
  coordinator.clear()
  let finish!: (value: QueryResponse) => void
  const pending = coordinator.run(
    input,
    () =>
      new Promise((resolve) => {
        finish = resolve
      })
  )
  coordinator.clear()
  finish(response(88))
  await pending
  await coordinator.run(input, execute)
  assert.equal(calls, 5)
})

test('display cache bounds retained values and concurrent work, rejecting excess queue entries', async () => {
  const coordinator = new DisplayQueryCoordinator(Date.now, 500, 2000, 1, 1)
  let finish!: (value: QueryResponse) => void
  let active = 0
  const first = coordinator.run(
    input,
    () =>
      new Promise((resolve) => {
        active++
        finish = resolve
      })
  )
  const second = coordinator.run(
    {
      ...input,
      query: 'second'
    },
    async () => {
      assert.equal(active, 0)

      return response(2)
    }
  )
  await assert.rejects(
    coordinator.run(
      {
        ...input,
        query: 'third'
      },
      async () => response()
    ),
    /capacity is busy/
  )
  active--
  finish(response())
  await Promise.all([first, second])
  coordinator.clear()
  let calls = 0
  const large = async () => {
    calls++

    return {
      ...response(),
      rows: [{ value: 'x'.repeat(1000) }]
    }
  }

  await coordinator.run(input, large)
  await coordinator.run(input, large)
  assert.equal(calls, 2)
})

test('browser query scheduler releases failed work and removes cancelled queued requests', async () => {
  const scheduler = new QueryScheduler(1)
  let finish!: () => void
  const first = scheduler.run(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve
      })
  )
  await Promise.resolve()
  const controller = new AbortController()
  let ran = false
  const cancelled = scheduler.run(async () => {
    ran = true
  }, controller.signal)
  controller.abort()
  await assert.rejects(cancelled, { name: 'AbortError' })
  finish()
  await first
  assert.equal(ran, false)
  await assert.rejects(
    scheduler.run(async () => {
      throw new Error('failed')
    })
  )
  assert.equal(await scheduler.run(async () => 42), 42)
})

test('query HTTP compression negotiates encoding and preserves complete JSON and no-store policy', async () => {
  assert.equal(acceptsGzip('br, gzip;q=0.8'), true)
  assert.equal(acceptsGzip('gzip;q=0, *;q=1'), false)
  assert.equal(acceptsGzip('br'), false)
  const result = {
    ...response(),
    rows: Array.from({ length: 3000 }, (_, value) => ({ value }))
  }
  const app = createApp().use(defineEventHandler(event => sendQueryResponse(event, result)))
  const handler = toWebHandler(app)
  const compressed = await handler(
    new Request('http://test/query', { headers: { 'accept-encoding': 'gzip' } })
  )
  assert.equal(compressed.headers.get('content-encoding'), 'gzip')
  assert.equal(compressed.headers.get('cache-control'), 'no-store')
  assert.deepEqual(
    JSON.parse(gunzipSync(Buffer.from(await compressed.arrayBuffer())).toString()),
    result
  )
  const plain = await handler(
    new Request('http://test/query', { headers: { 'accept-encoding': 'gzip;q=0' } })
  )
  assert.equal(plain.headers.get('content-encoding'), null)
  assert.deepEqual(await plain.json(), result)
})

test('worker fleet stays bounded, coalesces pending updates and releases all workers after unmount', async () => {
  const { ChartWorkerPool } =
    await import('~~/app/features/queries/infrastructure/chart-worker-pool')
  const workers: {
    onmessage?: (event: { data: unknown }) => void
    onerror?: () => void
    postMessage: (value: unknown) => void
    terminate: () => void
  }[] = []
  const dispatched: unknown[] = []
  let terminated = 0
  const pool = new ChartWorkerPool(() => {
    const worker = {
      postMessage: (value: unknown) => {
        dispatched.push(value)
      },
      terminate: () => {
        terminated++
      }
    }
    workers.push(worker)

    return worker as unknown as Worker
  })
  const leases = [pool.acquire(), pool.acquire(), pool.acquire()]
  const value = {
    results: [response()],
    options: defaultPanelOptions(),
    type: 'line' as const
  }
  let completed = 0

  for (const lease of leases) {
    lease.submit(value, () => {
      completed++
    })
  }

  leases[2]!.submit(
    {
      ...value,
      type: 'bar'
    },
    () => {
      completed++
    }
  )
  assert.equal(workers.length, 2)
  assert.equal(dispatched.length, 2)
  workers[0]!.onmessage!({ data: { series: [] } })
  assert.equal(dispatched.length, 3)
  assert.equal((dispatched[2] as { type: string }).type, 'bar')

  for (const lease of leases) {
    lease.dispose()
  }

  workers[1]!.onmessage!({ data: { series: [] } })
  assert.equal(completed, 1)
  assert.equal(terminated, 2)
})

test('uncached service reads stay fresh for alert evaluation and source edits invalidate display readings', async () => {
  const { MemoryStore } = await import('../support/memory-application')
  const { DataSourceService } =
    await import('~~/server/features/data-sources/application/data-source.service')
  let calls = 0
  const service = new DataSourceService(
    new MemoryStore(),
    {
      encrypt: value => value,
      decrypt: value => value
    },
    { query: async () => response(++calls) },
    undefined,
    new DisplayQueryCoordinator()
  )
  const sourceInput = {
    name: 'Synthetic',
    url: 'http://influx.test',
    queryLanguage: 'flux' as const,
    organization: 'test',
    database: 'sensor'
  }
  const source = await service.saveSource(sourceInput)
  const request = {
    ...input,
    dataSourceId: source.id
  }
  await service.queryForDisplay(request)
  await service.queryForDisplay(request)
  assert.equal(calls, 1)
  await service.query(request)
  await service.query(request)
  assert.equal(calls, 3)
  await service.saveSource(
    {
      ...sourceInput,
      database: 'updated'
    },
    source.id
  )
  assert.equal((await service.queryForDisplay(request)).rows[0]!.value, 4)
})

test('irregular stacked series align by timestamp rather than unrelated point indices', () => {
  const chart = canvasChartOptions(
    [
      {
        label: 'A',
        points: [
          {
            x: 10,
            y: 1
          },
          {
            x: 30,
            y: 3
          }
        ]
      },
      {
        label: 'B',
        points: [
          {
            x: 20,
            y: 2
          },
          {
            x: 30,
            y: 4
          }
        ]
      }
    ],
    'area',
    {
      ...defaultPanelOptions(),
      stacking: 'normal'
    },
    false,
    undefined,
    {
      width: 600,
      height: 250
    },
    [],
    theme
  )
  const series = chart.series as { data: [number, number | null][] }[]
  assert.deepEqual(series[0]!.data, [
    [10, 1],
    [20, null],
    [30, 3]
  ])
  assert.deepEqual(series[1]!.data, [
    [10, null],
    [20, 2],
    [30, 4]
  ])
})

test('blocked module workers fall back to identical preparation without leaking leases', async () => {
  const { ChartWorkerPool } =
    await import('~~/app/features/queries/infrastructure/chart-worker-pool')
  const pool = new ChartWorkerPool(() => {
    throw new Error('Worker unavailable')
  })
  const lease = pool.acquire()
  let count = 0
  lease.submit(
    {
      results: [response(8)],
      options: defaultPanelOptions(),
      type: 'line'
    },
    (packed) => {
      count++
      assert.equal(packed[0]!.statistics!.last, 8)
    }
  )
  assert.equal(count, 1)
  lease.dispose()
})

test('chart tooltips preserve zero, omit missing values and retain item timestamps without coercion', async () => {
  const { chartTooltipReadings } = await import('~~/app/features/queries/utils/chart-tooltip')
  const series = [
    {
      label: 'Temperature',
      field: 'temperature',
      points: []
    }
  ]
  const options = defaultPanelOptions()
  const timestamp = Date.parse('2026-12-08T00:00:00Z')
  assert.deepEqual(
    chartTooltipReadings(
      {
        seriesIndex: 0,
        value: 0,
        name: String(timestamp)
      },
      series,
      options
    ),
    [
      {
        series: series[0],
        value: 0,
        timestamp
      }
    ]
  )
  assert.deepEqual(
    chartTooltipReadings(
      [
        {
          seriesIndex: 0,
          value: [timestamp, null]
        },
        {
          seriesIndex: 0,
          value: null
        },
        null,
        undefined,
        {},
        {
          seriesIndex: 0,
          value: NaN
        }
      ],
      series,
      options
    ),
    []
  )
  assert.deepEqual(
    chartTooltipReadings(
      {
        seriesIndex: 0,
        value: [timestamp, 0.000012]
      },
      series,
      options
    ),
    [
      {
        series: series[0],
        value: 0.000012,
        timestamp
      }
    ]
  )
  assert.deepEqual(
    chartTooltipReadings(
      {
        seriesIndex: 0,
        value: 1
      },
      series,
      {
        ...options,
        fieldOptions: { temperature: { hideTooltip: true } }
      }
    ),
    []
  )
})

test('failed worker messages use fallback, surface preparation errors and continue serving other panels', async () => {
  const { ChartWorkerPool } =
    await import('~~/app/features/queries/infrastructure/chart-worker-pool')
  const workers: {
    onmessage?: (event: { data: unknown }) => void
    onmessageerror?: () => void
    postMessage: () => void
    terminate: () => void
  }[] = []
  let terminated = 0
  const pool = new ChartWorkerPool(() => {
    const worker = {
      postMessage: () => {},
      terminate: () => {
        terminated++
      }
    }
    workers.push(worker)

    return worker as unknown as Worker
  }, 1)
  const broken = pool.acquire()
  const valid = pool.acquire()
  let failures = 0
  let completed = 0
  const input = {
    results: [response(8)],
    options: defaultPanelOptions(),
    type: 'line' as const
  }
  broken.submit(
    {
      ...input,
      results: [null] as unknown as QueryResponse[]
    },
    () => {
      throw new Error('Unexpected success')
    },
    () => {
      failures++
    }
  )
  valid.submit(input, () => {
    completed++
  })
  workers[0]!.onmessageerror!()
  assert.equal(failures, 1)
  assert.equal(completed, 1)
  assert.equal(terminated, 1)
  broken.dispose()
  valid.dispose()
})

test('tooltip stack positions respect timestamps, signs and independent axes', async () => {
  const { chartStackValue } = await import('~~/app/features/queries/utils/chart-domain')
  const series = [
    {
      label: 'A',
      points: [
        {
          x: 10,
          y: 2
        },
        {
          x: 20,
          y: 3
        }
      ]
    },
    {
      label: 'B',
      points: [
        {
          x: 10,
          y: -4
        },
        {
          x: 20,
          y: -5
        }
      ]
    },
    {
      label: 'C',
      points: [
        {
          x: 20,
          y: 7
        }
      ]
    },
    {
      label: 'D',
      field: 'temperature',
      points: [
        {
          x: 20,
          y: 28
        }
      ]
    }
  ]
  const options = {
    ...defaultPanelOptions(),
    rightAxisFields: ['temperature']
  }
  assert.equal(chartStackValue(series, 2, 20, options), 10)
  assert.equal(chartStackValue(series, 1, 20, options), -5)
  assert.equal(chartStackValue(series, 3, 20, options), 28)
  assert.equal(chartStackValue(series, 2, 10, options), 2)
})
