import type { QueryBatch } from '../transport/query-stream'
import type { QueryOverview, QueryRow, SensorSummary } from '../domain/query-overview'
import { sensorKey, sensorMetadata } from '../domain/query-overview'

type Sample = {
  row: QueryRow
  time: number
  value: number
}
type Bucket = {
  first: Sample
  last: Sample
  min: Sample
  max: Sample
}
type Series = {
  summary: SensorSummary
  buckets: Map<number, Bucket>
  lastTime: number
  nonNullTime: number
}
/** Streaming, bounded drawing geometry; all reductions use original values, never sampled rows. */
export class QueryOverviewBuilder {
  private readonly groups = new Map<string, Series>()

  private readonly columns = new Set<string>()

  private count = 0

  private window?: QueryBatch['timeRange']

  private fallbackIndex = 0

  private buckets = 512

  constructor(
    private readonly viewport?: {
      from: number
      to: number
    },
    private readonly bucketTarget = 512
  ) {
    this.buckets = bucketTarget
  }

  add(batch: QueryBatch) {
    this.window ??= batch.timeRange
    batch.columns.forEach(column => this.columns.add(column))
    const from = this.viewport?.from ?? Date.parse(this.window?.from ?? '')
    const to = this.viewport?.to ?? Date.parse(this.window?.to ?? '')

    for (const row of batch.rows) {
      this.count++
      const timestamp = row._time ?? row.time
      const time = typeof timestamp === 'string' ? Date.parse(timestamp) : this.fallbackIndex++
      const entries =
        '_value' in row
          ? [['_value', row._value] as const]
          : Object.entries(row).filter(
              ([key, value]) =>
                !sensorMetadata.has(key)
                && (typeof value === 'number' || typeof value === 'boolean' || value === null)
            )

      for (const [field, value] of entries) {
        const key = sensorKey(row, field)
        let group = this.groups.get(key)

        if (!group) {
          if (this.groups.size >= 512) {
            throw new Error(
              'The query returns more than 512 sensor series. Filter the sensor selection.'
            )
          }

          group = {
            summary: {
              key,
              field,
              row,
              statistics: {
                count: 0,
                last: 0,
                lastNotNull: 0,
                min: 0,
                max: 0,
                sum: 0,
                mean: 0
              },
              lastValue: null,
              lastNonNullValue: null
            },
            buckets: new Map(),
            lastTime: -Infinity,
            nonNullTime: -Infinity
          }
          this.groups.set(key, group)
          const next = Math.max(
            Math.min(16, this.bucketTarget),
            this.bucketTarget / 2 ** Math.floor(Math.log2(Math.max(1, this.groups.size)))
          )

          if (next < this.buckets) {
            this.buckets = next

            for (const series of this.groups.values()) {
              const old = [...series.buckets.values()]
              series.buckets.clear()

              for (const bucket of old) {
                for (const sample of [bucket.first, bucket.min, bucket.max, bucket.last]) {
                  this.sample(series, sample, from, to)
                }
              }
            }
          }
        }

        const summary = group.summary

        if (time >= group.lastTime) {
          group.lastTime = time
          summary.lastAt = time
          summary.lastValue = value ?? null
          summary.row = row
        }

        if (value !== null && value !== undefined && time >= group.nonNullTime) {
          group.nonNullTime = time
          summary.lastNonNullAt = time
          summary.lastNonNullValue = value
        }

        if (typeof value !== 'number' || !Number.isFinite(value)) {
          continue
        }

        const stats = summary.statistics
        stats.count++
        stats.sum += value
        stats.mean += (value - stats.mean) / stats.count
        stats.min = stats.count === 1 ? value : Math.min(stats.min, value)
        stats.max = stats.count === 1 ? value : Math.max(stats.max, value)

        if (time >= (summary.numericLastAt ?? -Infinity)) {
          summary.numericLastAt = time
          stats.last = stats.lastNotNull = value
        }

        if (Number.isFinite(time)) {
          this.sample(
            group,
            {
              row,
              time,
              value
            },
            from,
            to
          )
        }
      }
    }
  }

  /** Fold cached block summaries without scanning unchanged original rows. */
  merge(batch: QueryBatch) {
    if (!batch.overview) {
      this.add(batch)

      return
    }

    const previous = new Map(
      [...this.groups].map(([key, group]) => [
        key,
        {
          ...group.summary,
          statistics: { ...group.summary.statistics }
        }
      ])
    )
    const count = this.count
    this.add(batch)
    this.count = count + batch.overview.rowCount

    for (const incoming of batch.overview.series) {
      const group = this.groups.get(incoming.key)

      if (!group) {
        continue
      }

      const old = previous.get(incoming.key)

      if (!old) {
        group.summary = {
          ...incoming,
          statistics: { ...incoming.statistics }
        }
        continue
      }

      const a = old.statistics
      const b = incoming.statistics
      const total = a.count + b.count
      const newer = (incoming.lastAt ?? -Infinity) >= (old.lastAt ?? -Infinity)
      const newerNonNull = (incoming.lastNonNullAt ?? -Infinity) >= (old.lastNonNullAt ?? -Infinity)
      const newerNumeric = (incoming.numericLastAt ?? -Infinity) >= (old.numericLastAt ?? -Infinity)
      group.summary = {
        ...(newer ? incoming : old),
        lastNonNullValue: newerNonNull ? incoming.lastNonNullValue : old.lastNonNullValue,
        lastNonNullAt: newerNonNull ? incoming.lastNonNullAt : old.lastNonNullAt,
        numericLastAt: newerNumeric ? incoming.numericLastAt : old.numericLastAt,
        statistics: {
          count: total,
          sum: a.sum + b.sum,
          mean: total ? a.mean + ((b.mean - a.mean) * b.count) / total : 0,
          min: !a.count ? b.min : !b.count ? a.min : Math.min(a.min, b.min),
          max: !a.count ? b.max : !b.count ? a.max : Math.max(a.max, b.max),
          last: newerNumeric ? b.last : a.last,
          lastNotNull: newerNumeric ? b.lastNotNull : a.lastNotNull
        }
      }
    }
  }

  /** A block summary is lossless for drawing only when all its rows share one current bucket. */
  canSummarize(from: number, to: number) {
    const start = this.viewport?.from ?? Date.parse(this.window?.from ?? '')
    const stop = this.viewport?.to ?? Date.parse(this.window?.to ?? '')

    return (
      Number.isFinite(start)
      && Number.isFinite(stop)
      && stop > start
      && this.bucketIndex(from, start, stop) === this.bucketIndex(to, start, stop)
    )
  }

  private bucketIndex(time: number, from: number, to: number) {
    return Math.max(
      0,
      Math.min(this.buckets - 1, Math.floor(((time - from) / (to - from)) * this.buckets))
    )
  }

  private sample(group: Series, sample: Sample, from: number, to: number) {
    if (this.viewport && (sample.time < from || sample.time > to)) {
      return
    }

    const index =
      Number.isFinite(from) && Number.isFinite(to) && to > from
        ? this.bucketIndex(sample.time, from, to)
        : Math.floor(sample.time) % this.buckets
    const bucket = group.buckets.get(index)

    if (!bucket) {
      group.buckets.set(index, {
        first: sample,
        last: sample,
        min: sample,
        max: sample
      })
    } else {
      if (sample.time < bucket.first.time) {
        bucket.first = sample
      }

      if (sample.time > bucket.last.time) {
        bucket.last = sample
      }

      if (
        sample.value < bucket.min.value
        || (sample.value === bucket.min.value && sample.time < bucket.min.time)
      ) {
        bucket.min = sample
      }

      if (
        sample.value > bucket.max.value
        || (sample.value === bucket.max.value && sample.time < bucket.max.time)
      ) {
        bucket.max = sample
      }
    }
  }

  snapshot(complete = false, snapshotId?: string): QueryBatch {
    const selected = new Set<QueryRow>()

    for (const group of this.groups.values()) {
      selected.add(group.summary.row)

      for (const bucket of group.buckets.values()) {
        for (const item of [bucket.first, bucket.min, bucket.max, bucket.last]) {
          selected.add(item.row)
        }
      }
    }

    const overview: QueryOverview = {
      rowCount: this.count,
      complete,
      series: [...this.groups.values()].map(group => ({
        ...group.summary,
        statistics: { ...group.summary.statistics }
      })),
      ...(snapshotId ? { snapshotId } : {})
    }

    return {
      rows: [...selected],
      columns: [...this.columns],
      timeRange: this.window,
      overview,
      replace: true,
      rowCount: this.count,
      complete
    }
  }
}
