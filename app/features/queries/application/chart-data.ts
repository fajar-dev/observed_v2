import { decodeQueryBatch } from '#shared/transport/query-stream'
import { queryRowBlocks } from '#shared/transport/query-rows'
import type { QueryBlock } from '#shared/transport/query-rows'
import type { PanelOptions } from '#shared/domain/panel'
import type { QueryResponse } from '#shared/domain/query'
import type { TimeSeries } from '../domain/time-series'
import {
  timeSeriesBounds,
  toTimeSeries,
  toValueSeries,
  transformResults
} from '../domain/time-series'
import { sampleChartSeries } from '../utils/chart-sampling'

export interface ChartDataInput {
  results: QueryResponse[]
  options: PanelOptions
  type: 'line' | 'area' | 'bar'
  blocks?: {
    index: number
    blocks: QueryBlock[]
  }[]
  viewport?: {
    from: number
    to: number
  }
  values?: boolean
}
export interface PackedSeries extends Omit<TimeSeries, 'points' | 'samples'> {
  coordinates: Float64Array
}

/** Preserve original reductions before reducing only drawing geometry. */
export function prepareChartData(input: ChartDataInput): PackedSeries[] {
  if (input.blocks?.length) {
    return prepareStreamedChartData(input)
  }

  const transformed = transformResults(input.results, input.options)
  const original = input.values
    ? toValueSeries(transformed, input.options)
    : toTimeSeries(transformed, input.options.displayName, input.options)
  const bounds = timeSeriesBounds(
    original,
    input.viewport
      ? {
          from: new Date(input.viewport.from).toISOString(),
          to: new Date(input.viewport.to).toISOString()
        }
      : input.results.find(result => result.timeRange)?.timeRange
  )
  const visible = input.viewport
    ? original.map(series => ({
        ...series,
        points: series.points.filter(
          point => point.x >= input.viewport!.from && point.x <= input.viewport!.to
        )
      }))
    : original
  const plotted =
    input.type === 'bar' || input.options.stacking === 'normal'
      ? visible
      : sampleChartSeries(visible, 1024, bounds)

  return plotted.map((item, index) => {
    const source = original[index]!
    const count = source.points.length
    const last = source.points.at(-1)?.y ?? 0
    const statistics = source.statistics
      ? { ...source.statistics }
      : {
          last,
          lastNotNull: last,
          count,
          min: count ? Infinity : 0,
          max: count ? -Infinity : 0,
          sum: 0,
          mean: 0
        }

    if (!source.statistics) {
      for (const point of source.points) {
        statistics.min = Math.min(statistics.min, point.y)
        statistics.max = Math.max(statistics.max, point.y)
        statistics.sum += point.y
        statistics.mean += point.y / count
      }
    }

    const coordinates = new Float64Array(item.points.length * 2)
    item.points.forEach((point, position) => {
      coordinates[position * 2] = point.x
      coordinates[position * 2 + 1] = point.y
    })

    return {
      ...(Object.hasOwn(source, 'lastValue')
        ? {
            lastValue: source.lastValue,
            lastNonNullValue: source.lastNonNullValue
          }
        : {}),
      id: item.id,
      label: item.label,
      field: item.field,
      queryIndex: item.queryIndex,
      statistics,
      coordinates
    }
  })
}

export function unpackChartData(packed: PackedSeries[]): TimeSeries[] {
  return packed.map(({ coordinates, ...item }) => ({
    ...item,
    points: Array.from({ length: coordinates.length / 2 }, (_, index) => ({
      x: coordinates[index * 2]!,
      y: coordinates[index * 2 + 1]!
    }))
  }))
}

/** Structured-clone friendly representation without expanding exact binary rows. */
export function serializableChartInput(input: ChartDataInput): ChartDataInput {
  const blocks: NonNullable<ChartDataInput['blocks']> = []
  const results = input.results.map((result, index) => {
    const stored = queryRowBlocks(result.rows)

    if (!stored) {
      return result
    }

    blocks.push({
      index,
      blocks: stored
    })

    return {
      ...result,
      rows: []
    }
  })

  return {
    ...input,
    results,
    blocks
  }
}

/** Reduce original samples while retaining first/min/max/last per screen bucket, never hourly means. */
function prepareStreamedChartData(input: ChartDataInput): PackedSeries[] {
  type Point = {
    x: number
    y: number
  }
  type Group = {
    item: TimeSeries
    statistics: NonNullable<TimeSeries['statistics']>
    buckets: Map<
      number,
      {
        first: Point
        last: Point
        min: Point
        max: Point
      }
    >
    lastTime: number
    lastSampleTime: number
    lastNonNullTime: number
  }
  const groups = new Map<string, Group>()
  let min =
    input.viewport?.from
    ?? Date.parse(input.results.find(result => result.timeRange)?.timeRange?.from ?? '')
  let max =
    input.viewport?.to
    ?? Date.parse(input.results.find(result => result.timeRange)?.timeRange?.to ?? '')
  const each = (visit: (series: TimeSeries) => void) => {
    input.results.forEach((result, index) => {
      const blocks = input.blocks?.find(item => item.index === index)?.blocks
      const batches = blocks
        ? blocks.map(block => () => decodeQueryBatch(block.bytes).rows)
        : [() => result.rows]

      for (const batch of batches) {
        const current = {
          ...result,
          rows: batch(),
          queryIndex: 'queryIndex' in result ? result.queryIndex : index,
          queryCount: 'queryCount' in result ? result.queryCount : input.results.length
        }

        for (const series of input.values
          ? toValueSeries(transformResults([current], input.options), input.options)
          : toTimeSeries(
              transformResults([current], input.options),
              input.options.displayName,
              input.options
            )) {
          visit(series)
        }
      }
    })
  }

  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    min = Infinity
    max = -Infinity
    each((series) => {
      for (const point of series.points) {
        min = Math.min(min, point.x)
        max = Math.max(max, point.x)
      }
    })
  }

  const span = Math.max(1, max - min)
  each((series) => {
    const key = series.id ?? series.label
    let group = groups.get(key)

    if (!group) {
      if (groups.size >= 24) {
        return
      }

      group = {
        item: series,
        lastTime: -Infinity,
        lastSampleTime: -Infinity,
        lastNonNullTime: -Infinity,
        buckets: new Map(),
        statistics: {
          count: 0,
          min: Infinity,
          max: -Infinity,
          mean: 0,
          sum: 0,
          last: 0,
          lastNotNull: 0
        }
      }
      group.item = {
        ...series,
        points: []
      }
      groups.set(key, group)
    }

    const stats = group.statistics

    for (const sample of series.samples ?? []) {
      if (sample.x >= group.lastSampleTime) {
        group.lastSampleTime = sample.x
        group.item.lastValue = sample.value
      }

      if (sample.value !== null && sample.x >= group.lastNonNullTime) {
        group.lastNonNullTime = sample.x
        group.item.lastNonNullValue = sample.value
      }
    }

    for (const point of series.points) {
      stats.count++
      stats.min = Math.min(stats.min, point.y)
      stats.max = Math.max(stats.max, point.y)
      stats.sum += point.y
      stats.mean += (point.y - stats.mean) / stats.count

      if (point.x >= group.lastTime) {
        group.lastTime = point.x
        stats.last = stats.lastNotNull = point.y
      }

      if (point.x < min || point.x > max) {
        continue
      }

      const bucket = Math.max(0, Math.min(1023, Math.floor(((point.x - min) / span) * 1024)))
      const item = group.buckets.get(bucket)

      if (!item) {
        group.buckets.set(bucket, {
          first: point,
          last: point,
          min: point,
          max: point
        })
      } else {
        if (point.x < item.first.x) {
          item.first = point
        }

        if (point.x > item.last.x) {
          item.last = point
        }

        if (point.y < item.min.y) {
          item.min = point
        }

        if (point.y > item.max.y) {
          item.max = point
        }
      }
    }
  })

  return [...groups.values()].map(({ item, statistics, buckets }) => {
    const points = [...buckets.values()]
      .flatMap(bucket => [...new Set([bucket.first, bucket.min, bucket.max, bucket.last])])
      .sort((a, b) => a.x - b.x)
    const coordinates = new Float64Array(points.length * 2)
    points.forEach((point, index) => {
      coordinates[index * 2] = point.x
      coordinates[index * 2 + 1] = point.y
    })

    return {
      ...item,
      statistics,
      coordinates
    }
  })
}
