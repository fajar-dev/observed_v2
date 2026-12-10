import { queryPresentationLimits } from '#shared/config/query-limits'
import { reusableSnapshot, rollingWindow } from '../domain/rolling-window'
import type { QuerySnapshot, QueryWindowPart, RollingWindow } from '../domain/rolling-window'
import { ApplicationError } from '~~/server/domain/application-error'
import type { QueryExecutionContext } from '~~/server/domain/ports'
import { queryWindow } from '#shared/utils/query-interpolation'
import { rollingIdentity } from '../domain/rolling-query'
import type { RollingPolicy } from '../domain/rolling-query'
import { queryCsv } from '#shared/utils/query-csv'
import type { QueryRequest, QueryResponse, QueryResultPage } from '#shared/domain/query'
import type { QueryBatch } from '#shared/transport/query-stream'
import { QueryOverviewBuilder } from '#shared/utils/query-overview'
import type { QueryResultStore } from '~~/server/domain/query-result-store'

export class QueryPresentationService {
  constructor(
    private readonly store: QueryResultStore,
    private readonly execute: (
      input: QueryRequest,
      signal?: AbortSignal,
      context?: QueryExecutionContext
    ) => AsyncIterable<QueryBatch>,
    private readonly now = Date.now,
    private readonly policy?: (input: QueryRequest) => Promise<RollingPolicy | undefined>
  ) {}

  private readonly snapshots = new Map<string, QuerySnapshot>()

  async* stream(
    owner: string,
    input: QueryRequest,
    signal?: AbortSignal,
    previousResultId?: string
  ): AsyncGenerator<QueryBatch> {
    const window = queryWindow(input, this.now())
    const policy = !input.from && !input.to ? await this.policy?.(input) : undefined
    const identity = rollingIdentity(input, policy?.version)
    const previous = previousResultId ? this.snapshots.get(previousResultId) : undefined
    const start = Date.parse(window.start)
    const stop = Date.parse(window.stop)
    const plan =
      policy && previous && reusableSnapshot(previous, owner, identity, start, stop, this.now())
        ? rollingWindow(start, stop, previous.stop, policy)
        : undefined

    if (plan && policy && previous) {
      try {
        yield* this.present(
          owner,
          input,
          window,
          signal,
          {
            ...previous,
            id: previousResultId!,
            policy,
            plan
          },
          identity
        )

        return
      } catch (error) {
        if (
          signal?.aborted
          || !(error instanceof ApplicationError)
          || !['QUERY_RESULT_EXPIRED', 'ROLLING_UNSUPPORTED'].includes(error.code ?? '')
        ) {
          throw error
        }
      }
    }

    yield* this.present(
      owner,
      input,
      window,
      signal,
      undefined,
      identity,
      Boolean(previousResultId)
    )
  }

  private async* present(
    owner: string,
    input: QueryRequest,
    window: ReturnType<typeof queryWindow>,
    signal?: AbortSignal,
    previous?: QuerySnapshot & {
      id: string
      policy: RollingPolicy
      plan: RollingWindow
    },
    identity = '',
    rebased = false
  ) {
    const handle = await this.store.create(owner)
    const builder = new QueryOverviewBuilder()
    builder.add({
      columns: [],
      rows: [],
      timeRange: {
        from: window.start,
        to: window.stop
      }
    })
    let published = 0
    let committed = false
    let duration = 0
    const columnSet = new Set<string>()
    const started = this.now()
    const start = Date.parse(window.start)
    const stop = Date.parse(window.stop)
    const parts: QueryWindowPart[] = previous?.plan.parts ?? [
      {
        from: start,
        to: stop,
        kind: 'source'
      }
    ]
    const fetchedFrom = previous?.plan.fetchedFrom

    try {
      for (const part of parts) {
        if (part.kind === 'cache' && previous) {
          for await (const batch of this.store.retain(
            handle.id,
            previous.id,
            owner,
            part.from,
            part.to,
            !previous.policy.windowEnd,
            Boolean(previous.policy.windowEnd),
            signal,
            (from, to) => builder.canSummarize(from, to)
          )) {
            builder.merge(batch)
            batch.columns.forEach(column => columnSet.add(column))
          }

          continue
        }

        for await (const batch of this.readPart(input, part, window, previous?.policy, signal)) {
          batch.columns.forEach(column => columnSet.add(column))
          duration += batch.complete ? (batch.duration ?? 0) : 0

          if (batch.rows.length) {
            await this.store.append(handle.id, {
              ...batch,
              complete: false
            })
          }

          builder.add(batch)

          if (
            !previous
            && !batch.complete
            && this.now() - published >= queryPresentationLimits.publicationIntervalMs
          ) {
            published = this.now()
            yield builder.snapshot()
          }
        }
      }

      const result = builder.snapshot(true, handle.id)
      await this.store.append(handle.id, {
        columns: [...columnSet],
        rows: [],
        complete: true,
        rowCount: result.rowCount,
        duration,
        timeRange: {
          from: window.start,
          to: window.stop
        }
      })
      await this.store.complete(handle.id)
      committed = true
      this.snapshots.set(handle.id, {
        owner,
        identity,
        start,
        stop,
        initialized: previous?.initialized ?? started
      })

      while (this.snapshots.size > queryPresentationLimits.snapshotIdentities) {
        this.snapshots.delete(this.snapshots.keys().next().value!)
      }

      if (result.overview) {
        result.overview.rolling = {
          mode: previous ? 'incremental' : 'full',
          fetchedFrom,
          rebased
        }
      }

      yield {
        ...result,
        duration
      }
    } finally {
      if (!committed) {
        await this.store.discard(handle.id)
      }
    }
  }

  private async* readPart(
    input: QueryRequest,
    part: QueryWindowPart,
    window: ReturnType<typeof queryWindow>,
    policy?: RollingPolicy,
    signal?: AbortSignal
  ): AsyncGenerator<QueryBatch> {
    let completed = false
    let received = 0

    for await (const batch of this.execute(
      {
        ...input,
        from: new Date(part.from).toISOString(),
        to: new Date(part.to).toISOString()
      },
      signal,
      { interval: window.interval }
    )) {
      signal?.throwIfAborted()

      if (batch.error) {
        throw new ApplicationError({
          statusCode: batch.status ?? 502,
          statusMessage: batch.error
        })
      }

      if (completed) {
        throw new Error('Query stream continued after completion')
      }

      received += batch.rows.length

      if (batch.complete) {
        if (batch.rowCount !== received) {
          throw new Error('Query stream row count does not match the received result')
        }

        completed = true
      }

      if (
        policy
        && batch.rows.some(row => !Number.isFinite(Date.parse(String(row._time ?? row.time))))
      ) {
        throw new ApplicationError({
          statusCode: 409,
          code: 'ROLLING_UNSUPPORTED',
          statusMessage: 'Incremental rows require original timestamps'
        })
      }

      // Flux marks window ends; InfluxQL marks starts and includes the requested stop.
      const rows = policy?.windowEnd
        ? batch.rows.filter(row => Date.parse(String(row._time ?? row.time)) > part.from)
        : policy?.aggregated && part.to < Date.parse(window.stop)
          ? batch.rows.filter(row => Date.parse(String(row._time ?? row.time)) < part.to)
          : batch.rows
      yield {
        ...batch,
        rows,
        timeRange: {
          from: window.start,
          to: window.stop
        }
      }
    }

    if (!completed) {
      throw new Error('Query stream ended before completion')
    }
  }

  async page(owner: string, id: string, page: number, limit: number): Promise<QueryResultPage> {
    const batch = await this.store.read(id, owner, (page - 1) * limit, limit)

    return {
      columns: batch.columns,
      rows: batch.rows,
      duration: batch.duration ?? 0,
      truncated: false,
      timeRange: batch.timeRange,
      pagination: {
        page,
        limit,
        total: batch.rowCount ?? 0
      }
    }
  }

  async viewport(
    owner: string,
    id: string,
    from: number,
    to: number,
    signal?: AbortSignal
  ): Promise<QueryResponse> {
    const builder = new QueryOverviewBuilder({
      from,
      to
    })
    let duration = 0

    for await (const batch of this.store.scan(id, owner, signal)) {
      builder.add(batch)
      duration = batch.duration ?? duration
    }

    const result = builder.snapshot(true, id)

    return {
      columns: result.columns,
      rows: result.rows,
      duration,
      truncated: false,
      timeRange: {
        from: new Date(from).toISOString(),
        to: new Date(to).toISOString()
      },
      overview: result.overview
    }
  }

  async* csv(owner: string, id: string, signal?: AbortSignal) {
    const metadata = await this.store.read(id, owner, 0, 1)
    const header = queryCsv([
      {
        columns: metadata.columns,
        rows: [],
        duration: 0,
        truncated: false
      }
    ])
    yield header + '\r\n'

    for await (const batch of this.store.scan(id, owner, signal)) {
      if (!batch.rows.length) {
        continue
      }

      yield (
        queryCsv([
          {
            columns: metadata.columns,
            rows: batch.rows,
            duration: 0,
            truncated: false
          }
        ]).slice(header.length + 2) + '\r\n'
      )
    }
  }

  close() {
    this.snapshots.clear()

    return this.store.close()
  }
}
