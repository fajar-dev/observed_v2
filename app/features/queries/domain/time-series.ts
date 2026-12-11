import { sensorKey } from '#shared/domain/query-overview'
import type { QueryResult } from './query-result'
import type { Cell, QueryResponse } from '#shared/domain/query'
import type { PanelOptions } from '#shared/domain/panel'
import { dictionaryValue, fieldAppearance } from './field-appearance'

export const chartPalette = [
  '#356f9f',
  '#1c9b85',
  '#cb8d37',
  '#8169b4',
  '#c46786',
  '#289aac',
  '#718bcc',
  '#65b599'
]

export interface TimeSeries {
  lastValue?: Cell
  lastNonNullValue?: Cell
  id?: string
  queryIndex?: number
  hasHistory?: boolean
  label: string
  field?: string
  points: {
    x: number
    y: number
  }[]
  statistics?: Record<PanelOptions['reducer'], number>
  samples?: {
    x: number
    value: Cell
  }[]
}

export function transformResults(results: QueryResponse[], options: PanelOptions): QueryResponse[] {
  if (
    !options.hiddenFields.length
    && !Object.keys(options.renameFields ?? {}).length
    && !options.fieldOrder?.length
  ) {
    return results
  }

  const hidden = new Set(options.hiddenFields)
  const order = (options.fieldOrder ?? []).map(
    key => dictionaryValue(options.renameFields, key) || key
  )

  return results.map(result => ({
    ...result,
    overview: result.overview
      ? {
          ...result.overview,
          series: result.overview.series
            .filter(item => !hidden.has(item.field))
            .map((item) => {
              const row = Object.fromEntries(
                Object.entries(item.row)
                  .filter(([key]) => !hidden.has(key))
                  .map(([key, value]) => [dictionaryValue(options.renameFields, key) || key, value])
              )
              const field = dictionaryValue(options.renameFields, item.field) || item.field

              return {
                ...item,
                row,
                field,
                key: sensorKey(row, field)
              }
            })
        }
      : undefined,
    columns: result.columns
      .filter(column => !hidden.has(column))
      .map(column => dictionaryValue(options.renameFields, column) || column)
      .sort((a, b) => {
        const first = order.indexOf(a)
        const second = order.indexOf(b)

        return (first < 0 ? 1000 : first) - (second < 0 ? 1000 : second)
      }),
    rows: result.rows
      .filter(row => typeof row._field !== 'string' || !hidden.has(row._field))
      .map(row =>
        Object.fromEntries(
          Object.entries(row)
            .filter(([key]) => !hidden.has(key))
            .map(([key, value]) => [dictionaryValue(options.renameFields, key) || key, value])
        )
      )
  }))
}

function buildSeries(
  results: QueryResult[],
  displayName?: string,
  options?: PanelOptions,
  includeValues = false,
  limit = 24,
  selection?: ReadonlySet<string>,
  metadataOnly = false
): TimeSeries[] {
  const groups = new Map<string, TimeSeries>()
  const firstTimes = new Map<string, number>()
  const metadata = new Set([
    '_time',
    'time',
    '_field',
    '_measurement',
    'result',
    'table',
    '_start',
    '_stop'
  ])
  results.forEach((result, resultIndex) =>
    result.rows.forEach((row, index) => {
      const queryIndex = result.queryIndex ?? resultIndex
      const queryCount = result.queryCount ?? results.length
      const timestamp = row._time ?? row.time
      const x = typeof timestamp === 'string' ? Date.parse(timestamp) : index

      if (!Number.isFinite(x)) {
        return
      }

      let entries = Object.entries(row).filter(
        ([key, value]) =>
          !metadata.has(key)
          && (includeValues
            ? value === null
            || typeof value === 'boolean'
            || (typeof value === 'number' && Number.isFinite(value))
            : typeof value === 'number' && Number.isFinite(value))
      )

      if (includeValues && '_value' in row) {
        entries = [['_value', row._value!]]
      } else if (includeValues && !entries.length) {
        entries = Object.entries(row).filter(
          ([key, value]) => !metadata.has(key) && typeof value === 'string'
        )
      }

      const valueKeys = new Set(entries.map(([key]) => key))
      const tags = Object.entries(row).filter(
        ([key, value]) => typeof value === 'string' && !metadata.has(key) && !valueKeys.has(key)
      )

      for (const [key, value] of entries) {
        const identity = [
          queryCount > 1 ? String.fromCharCode(65 + queryIndex) : '',
          row._measurement,
          row._field ?? key,
          ...tags.map(([tag, value]) => `${tag}=${value}`)
        ]
          .filter(Boolean)
          .join(' · ')

        if (selection && !selection.has(identity) && !selection.has(String(row._field ?? key))) {
          continue
        }

        const appearance = options ? fieldAppearance(String(row._field ?? key), options) : {}

        if (appearance.hideViz) {
          continue
        }

        const alias = options?.queryAliases?.[String(queryIndex)]
          ?.replace(
            /\$tag_([A-Za-z_]\w*)|\[\[tag_([^\]]+)\]\]/g,
            (_match, first: string, second: string) => String(row[first || second] ?? '')
          )
          .replaceAll('$measurement', String(row._measurement ?? ''))
          .replaceAll('$col', String(row._field ?? key))
        const template = alias?.trim() || appearance.displayName || displayName
        const label =
          template
            ?.replace(/\$\{__field\.labels\.([^}]+)\}/g, (_match, name: string) =>
              String(row[name] ?? '')
            )
            .replaceAll('${__field.name}', String(row._field ?? key)) || identity

        if (!groups.has(identity) && groups.size < limit) {
          const summary = result.overview?.series.find(item => item.key === sensorKey(row, key))
          groups.set(identity, {
            ...(summary
              ? {
                  statistics: summary.statistics,
                  lastValue: summary.lastValue,
                  lastNonNullValue: summary.lastNonNullValue
                }
              : {}),
            id: identity,
            queryIndex,
            label,
            field: String(row._field ?? key),
            points: [],
            ...(includeValues && !metadataOnly ? { samples: [] } : {})
          })
        }

        const series = groups.get(identity)

        if (metadataOnly && series && typeof value === 'number' && Number.isFinite(value)) {
          if (!firstTimes.has(identity)) {
            firstTimes.set(identity, x)
          }

          series.hasHistory
            ||= firstTimes.get(identity) !== x || (series.statistics?.count ?? 0) > 1
        }

        if (!metadataOnly && typeof value === 'number' && Number.isFinite(value)) {
          series?.points.push({
            x,
            y: value
          })
        }

        series?.samples?.push({
          x,
          value
        })
      }
    })
  )

  return [...groups.values()].map(series => ({
    ...series,
    points: series.points.sort((a, b) => a.x - b.x),
    ...(series.samples ? { samples: series.samples.sort((a, b) => a.x - b.x) } : {})
  }))
}

export function toTimeSeries(
  results: QueryResponse[],
  displayName?: string,
  options?: PanelOptions
) {
  return buildSeries(results, displayName, options)
}

export function toValueSeries(results: QueryResponse[], options: PanelOptions, limit = 24) {
  return buildSeries(results, options.displayName, options, true, Math.max(1, Math.min(50, limit)))
}

/** Discover every returned sensor, or reduce only bound markers without a chart-series cap. */
export function toSensorMapSeries(
  results: QueryResponse[],
  options: PanelOptions,
  selected?: readonly string[]
) {
  if (selected?.length === 0) {
    return []
  }

  return buildSeries(
    results,
    options.displayName,
    options,
    true,
    Infinity,
    selected ? new Set(selected) : undefined,
    selected === undefined
  )
}

export function reduceDisplayValue(series: TimeSeries, reducer: PanelOptions['reducer']): Cell {
  if (reducer === 'last' && Object.hasOwn(series, 'lastValue')) {
    return series.lastValue ?? null
  }

  if (reducer === 'lastNotNull' && Object.hasOwn(series, 'lastNonNullValue')) {
    return series.lastNonNullValue ?? null
  }

  if (reducer === 'last' && series.samples) {
    return series.samples.at(-1)?.value ?? null
  }

  if (reducer === 'lastNotNull' && series.samples) {
    return series.samples.findLast(sample => sample.value !== null)?.value ?? null
  }

  if (reducer !== 'count' && !series.points.length && !series.statistics?.count) {
    return null
  }

  return reduceValues(series, reducer)
}

export function reduceValues(series: TimeSeries, reducer: PanelOptions['reducer']) {
  if (series.statistics) {
    return series.statistics[reducer]
  }

  const values = series.points.map(point => point.y)

  if (!values.length) {
    return 0
  }

  const reducers = {
    last: () => values.at(-1)!,
    lastNotNull: () => values.at(-1)!,
    mean: () => values.reduce((sum, value) => sum + value / values.length, 0),
    min: () => values.reduce((minimum, value) => Math.min(minimum, value), Infinity),
    max: () => values.reduce((maximum, value) => Math.max(maximum, value), -Infinity),
    sum: () => values.reduce((sum, value) => sum + value, 0),
    count: () => values.length
  }

  return reducers[reducer]()
}

// Exact endpoints avoid the extra, empty time blocks produced by a rounded linear axis.
export function timeSeriesBounds(series: TimeSeries[], timeRange?: QueryResponse['timeRange']) {
  const from = timeRange ? Date.parse(timeRange.from) : NaN
  const to = timeRange ? Date.parse(timeRange.to) : NaN

  if (Number.isFinite(from) && Number.isFinite(to) && from < to) {
    return {
      min: from,
      max: to
    }
  }

  let min = Infinity
  let max = -Infinity

  for (const item of series) {
    for (const point of item.points) {
      min = Math.min(min, point.x)
      max = Math.max(max, point.x)
    }
  }

  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    return undefined
  }

  return min === max
    ? {
        min: min - 1000,
        max: max + 1000
      }
    : {
        min,
        max
      }
}

export function seriesColor(item: TimeSeries, index: number, options: PanelOptions) {
  if (options.colorMode === 'fixed' || options.colorMode === 'thresholds') {
    return options.color
  }

  const override =
    fieldAppearance(item.field, options).color
    ?? dictionaryValue(options.fieldOptions, item.label)?.color

  if (override) {
    return override
  }

  const queryColor =
    item.queryIndex === undefined
      ? undefined
      : dictionaryValue(options.queryColors, String(item.queryIndex))

  if (queryColor) {
    return queryColor
  }

  const palette = options.palette ?? chartPalette

  return options.palette
    ? palette[index % palette.length]!
    : index === 0
      ? options.color
      : palette[index % palette.length]!
}
