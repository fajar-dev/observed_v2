import type { QueryExecutionContext } from '~~/server/domain/ports'
import { withFluxPrelude } from '#shared/utils/flux-prelude'
import { assertReadOnlyInfluxQl } from '../domain/read-only-influxql'
import { ApplicationError } from '~~/server/domain/application-error'
import { parse } from 'csv-parse/sync'
import { parse as streamParse } from 'csv-parse'
import { Readable } from 'node:stream'
import { streamRemote } from '~~/server/platform/http/remote-stream'
import type { QueryBatch } from '#shared/transport/query-stream'
import { fluxString } from '#shared/domain/query'
import type { Cell, QueryRequest, QueryResponse } from '#shared/domain/query'
import type { DataSourceInput } from '#shared/domain/data-source'
import { readRemote } from '~~/server/platform/http/remote-transport'
import {
  grafanaTimeMacros,
  interpolateVariables,
  queryWindow
} from '#shared/utils/query-interpolation'

import { defaultQueryLimits } from '#shared/config/query-limits'
import type { QueryLimits } from '#shared/config/query-limits'

type Row = Record<string, Cell>

class FluxRecords {
  private columns: string[] = []

  private types: string[] = []

  private defaults: string[] = []

  read(record: string[]): Row | undefined {
    if (record[0] === '#datatype') {
      this.columns = []
      this.types = record
      this.defaults = []
    } else if (record[0] === '#default') {
      this.defaults = record
    } else if (record[0]?.startsWith('#')) {
      return
    } else if (
      !this.columns.length
      || (record[1] === 'result' && record[2] === 'table')
      || (record[1] === 'error' && record[2] === 'reference')
    ) {
      if (
        record[0] !== ''
        || !['result', 'error'].includes(record[1] ?? '')
        || !['table', 'reference'].includes(record[2] ?? '')
      ) {
        throw new Error('Invalid Flux CSV header')
      }

      this.columns = record
    } else {
      const errorColumn = this.columns.indexOf('error')

      if (errorColumn >= 0 && record[errorColumn] && this.columns.includes('reference')) {
        throw new ApplicationError({
          statusCode: 502,
          statusMessage: 'Flux execution error',
          data: { message: record[errorColumn]!.slice(0, 1500) }
        })
      }

      const row: Row = Object.create(null)
      this.columns.forEach((column, index) => {
        if (!column || ['result', 'table', '_start', '_stop'].includes(column)) {
          return
        }

        const raw = record[index] || this.defaults[index]
        let value: Cell = raw ?? null

        if (raw && ['double', 'long', 'unsignedLong'].includes(this.types[index] ?? '')) {
          const numeric = Number(raw)
          value = !Number.isFinite(numeric)
            ? null
            : this.types[index] === 'double' || Number.isSafeInteger(numeric)
              ? numeric
              : raw
        }

        if (raw && this.types[index] === 'boolean') {
          value = raw === 'true'
        }

        row[column] = value
      })

      return row
    }
  }
}

function fluxRows(csv: string, rowLimit: number): Row[] {
  const decoder = new FluxRecords()
  const rows: Row[] = []

  for (const record of parse(csv, {
    relax_column_count: true,
    skip_empty_lines: true,
    bom: true
  }) as string[][]) {
    const row = decoder.read(record)

    if (row && rows.length <= rowLimit) {
      rows.push(row)
    }
  }

  return rows
}

function influxqlRows(data: string, rowLimit: number): Row[] {
  const response = JSON.parse(data) as {
    error?: string
    results?: {
      error?: string
      series?: {
        name: string
        tags?: Record<string, string>
        columns: string[]
        values: Cell[][]
      }[]
    }[]
  }
  const failure = response.error || response.results?.find(result => result.error)?.error

  if (failure) {
    throw new ApplicationError({
      statusCode: 502,
      statusMessage: 'InfluxQL execution error',
      data: { message: failure.slice(0, 1500) }
    })
  }

  if (!Array.isArray(response.results)) {
    throw new Error('Invalid InfluxQL result envelope')
  }

  const rows: Row[] = []

  for (const result of response.results) {
    for (const series of result.series ?? []) {
      for (const values of series.values) {
        rows.push({
          _measurement: series.name,
          ...series.tags,
          ...Object.fromEntries(
            series.columns.map((column, index) => [column, values[index] ?? null])
          )
        })

        if (rows.length > rowLimit) {
          return rows
        }
      }
    }
  }

  return rows
}

export class InfluxClient {
  constructor(
    private readonly request = readRemote,
    private readonly limits: QueryLimits = defaultQueryLimits,
    private readonly now: () => number = Date.now,
    private readonly streamRequest = streamRemote
  ) {}

  private read(url: URL, options: RequestInit, timeoutMs = this.limits.timeoutSeconds * 1000) {
    return this.request(url, options, {
      maxBytes: this.limits.responseMiB * 1024 * 1024,
      timeoutMs
    })
  }

  private decodeResponse(parseResponse: () => Row[]) {
    try {
      return parseResponse()
    } catch (error) {
      if (error instanceof ApplicationError) {
        throw error
      }

      throw new ApplicationError({
        statusCode: 502,
        statusMessage:
          'InfluxDB returned an invalid response. Check the data source URL and query language.',
        cause: error
      })
    }
  }

  async query(
    source: DataSourceInput,
    input: Omit<QueryRequest, 'dataSourceId'>
  ): Promise<QueryResponse> {
    const started = this.now()
    let window: ReturnType<typeof queryWindow>

    try {
      window = queryWindow(input, started)
    } catch (error) {
      throw new ApplicationError({
        statusCode: 422,
        statusMessage: error instanceof Error ? error.message : 'Invalid time range'
      })
    }

    const { start, stop, interval } = window
    let statement: string

    try {
      statement = grafanaTimeMacros(
        interpolateVariables(input.query, input.variables, source.queryLanguage),
        window
      )
    } catch (error) {
      throw new ApplicationError({
        statusCode: 422,
        statusMessage: error instanceof Error ? error.message : 'Invalid dashboard variable'
      })
    }

    const url = new URL(source.url)
    const headers: Record<string, string> = {}

    if (source.secret) {
      headers.Authorization =
        source.queryLanguage === 'influxql' && source.username
          ? `Basic ${Buffer.from(`${source.username}:${source.secret}`).toString('base64')}`
          : `Token ${source.secret}`
    }

    let rows: Row[]

    if (source.queryLanguage === 'flux') {
      url.pathname = `${url.pathname.replace(/\/$/, '')}/api/v2/query`
      url.searchParams.set('org', source.organization)
      const prelude = `option v = {timeRangeStart: time(v: "${start}"), timeRangeStop: time(v: "${stop}"), windowPeriod: ${interval}, defaultBucket: ${fluxString(source.database)}}`
      const query = withFluxPrelude(statement, prelude)
      const response = await this.read(
        url,
        {
          method: 'POST',
          headers: {
            ...headers,
            'Content-Type': 'application/json',
            'Accept': 'application/csv'
          },
          body: JSON.stringify({
            type: 'flux',
            query,
            dialect: { annotations: ['datatype', 'group', 'default'] }
          })
        },
        this.limits.timeoutSeconds * 1000
      )
      rows = this.decodeResponse(() => fluxRows(response, this.limits.rows))
    } else {
      const query = statement
        .replace(/\$timeFilter|\$__timeFilter\(\)/g, `time >= '${start}' AND time <= '${stop}'`)
        .replace(/\$__interval\b/g, interval)
      assertReadOnlyInfluxQl(query)
      url.pathname = `${url.pathname.replace(/\/$/, '')}/query`
      url.searchParams.set('db', source.database)
      url.searchParams.set('q', query)
      const response = await this.read(url, { headers }, this.limits.timeoutSeconds * 1000)
      rows = this.decodeResponse(() => influxqlRows(response, this.limits.rows))
    }

    const truncated = rows.length > this.limits.rows

    rows = rows.slice(0, this.limits.rows)

    return {
      rows,
      columns: [...new Set(rows.flatMap(Object.keys))],
      duration: this.now() - started,
      truncated,
      rowLimit: this.limits.rows,
      timeRange: {
        from: start,
        to: stop
      }
    }
  }

  /** Display stream preserves query semantics and emits complete results without a row-prefix cap. */
  async* stream(
    source: DataSourceInput,
    input: Omit<QueryRequest, 'dataSourceId'>,
    signal?: AbortSignal,
    context?: QueryExecutionContext
  ): AsyncGenerator<QueryBatch> {
    const started = this.now()
    let window: ReturnType<typeof queryWindow>
    let statement: string

    try {
      window = queryWindow(input, started)

      if (context) {
        window.interval = context.interval
      }

      statement = grafanaTimeMacros(
        interpolateVariables(input.query, input.variables, source.queryLanguage),
        window
      )
    } catch (error) {
      throw new ApplicationError({
        statusCode: 422,
        statusMessage:
          error instanceof Error ? error.message : 'Invalid query variables or time range'
      })
    }

    const url = new URL(source.url)
    const headers: Record<string, string> = {}

    if (source.secret) {
      headers.Authorization =
        source.queryLanguage === 'influxql' && source.username
          ? `Basic ${Buffer.from(`${source.username}:${source.secret}`).toString('base64')}`
          : `Token ${source.secret}`
    }

    let options: RequestInit

    if (source.queryLanguage === 'flux') {
      url.pathname = `${url.pathname.replace(/\/$/, '')}/api/v2/query`
      url.searchParams.set('org', source.organization)
      const prelude = `option v = {timeRangeStart: time(v: "${window.start}"), timeRangeStop: time(v: "${window.stop}"), windowPeriod: ${window.interval}, defaultBucket: ${fluxString(source.database)}}`
      options = {
        method: 'POST',
        headers: {
          ...headers,
          'Content-Type': 'application/json',
          'Accept': 'application/csv'
        },
        body: JSON.stringify({
          type: 'flux',
          query: withFluxPrelude(statement, prelude),
          dialect: { annotations: ['datatype', 'group', 'default'] }
        })
      }
    } else {
      statement = statement
        .replace(
          /\$timeFilter|\$__timeFilter\(\)/g,
          `time >= '${window.start}' AND time <= '${window.stop}'`
        )
        .replace(/\$__interval\b/g, window.interval)
      assertReadOnlyInfluxQl(statement)
      url.pathname = `${url.pathname.replace(/\/$/, '')}/query`
      url.searchParams.set('db', source.database)
      url.searchParams.set('q', statement)
      url.searchParams.set('chunked', 'true')
      url.searchParams.set('chunk_size', '1024')
      options = { headers }
    }

    let rows: Row[] = []
    let size = 0
    let count = 0
    const columns = new Set<string>()
    const timeRange = {
      from: window.start,
      to: window.stop
    }
    const flush = (): QueryBatch => {
      const batch = {
        rows,
        columns: [...columns],
        timeRange
      }
      rows = []
      size = 0

      return batch
    }

    try {
      const upstream = this.streamRequest(
        url,
        options,
        signal,
        Math.max(120000, this.limits.timeoutSeconds * 1000)
      )

      for await (const row of source.queryLanguage === 'flux'
        ? streamFluxRows(upstream)
        : streamInfluxQlRows(upstream)) {
        signal?.throwIfAborted()
        // Bound individual records and batches, never the total requested range or row count.
        const bytes = Object.entries(row).reduce(
          (total, [key, value]) =>
            total + key.length * 3 + (typeof value === 'string' ? value.length * 3 : 16),
          32
        )

        if (bytes > 512 * 1024) {
          throw new ApplicationError({
            statusCode: 422,
            statusMessage: 'An InfluxDB row exceeds the streaming record capacity'
          })
        }

        Object.keys(row).forEach(column => columns.add(column))

        if (columns.size > 1024) {
          throw new ApplicationError({
            statusCode: 422,
            statusMessage: 'This query returns too many distinct columns'
          })
        }

        if (rows.length && (rows.length >= 1024 || size + bytes > 256 * 1024)) {
          yield flush()
        }

        rows.push(row)
        size += bytes
        count++
      }

      if (rows.length) {
        yield flush()
      }

      yield {
        rows: [],
        columns: [...columns],
        complete: true,
        duration: this.now() - started,
        timeRange,
        rowCount: count
      }
    } catch (error) {
      if (signal?.aborted) {
        throw signal.reason
      }

      if (error instanceof ApplicationError) {
        throw error
      }

      throw new ApplicationError({
        statusCode: 502,
        statusMessage: 'InfluxDB returned an invalid or incomplete streaming response',
        cause: error
      })
    }
  }
}

async function* streamFluxRows(chunks: AsyncIterable<Uint8Array>): AsyncGenerator<Row> {
  const parser = streamParse({
    relax_column_count: true,
    skip_empty_lines: true,
    bom: true,
    max_record_size: 512 * 1024
  })
  const input = Readable.from(chunks)
  input.on('error', error => parser.destroy(error))
  input.pipe(parser)
  const decoder = new FluxRecords()

  try {
    for await (const record of parser) {
      const row = decoder.read(record as string[])

      if (row) {
        yield row
      }
    }
  } finally {
    input.destroy()
    parser.destroy()
  }
}

async function* streamInfluxQlRows(chunks: AsyncIterable<Uint8Array>): AsyncGenerator<Row> {
  const decoder = new TextDecoder()
  let pending = ''

  for await (const chunk of chunks) {
    pending += decoder.decode(chunk, { stream: true })
    let end: number

    while ((end = pending.indexOf('\n')) >= 0) {
      const line = pending.slice(0, end).trim()
      pending = pending.slice(end + 1)

      if (line.length > 4 * 1024 * 1024) {
        throw new Error('InfluxQL chunk exceeds capacity')
      }

      if (line) {
        yield* influxqlRows(line, Infinity)
      }
    }

    if (pending.length > 4 * 1024 * 1024) {
      throw new Error('InfluxQL chunk exceeds capacity')
    }
  }

  pending += decoder.decode()

  if (pending.trim()) {
    yield* influxqlRows(pending, Infinity)
  }
}
