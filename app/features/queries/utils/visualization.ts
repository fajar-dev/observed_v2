import { formatDateTime, formatTime } from '~/core/utils/date-time'
import type { QueryResult } from '../domain/query-result'
import type { Cell, QueryResponse } from '#shared/domain/query'
import { findValueMapping } from '#shared/utils/value-mappings'
import type { PanelOptions } from '#shared/domain/panel'

function dictionaryValue<T>(dictionary: Record<string, T> | undefined, key: string): T | undefined {
  return dictionary && Object.hasOwn(dictionary, key) ? dictionary[key] : undefined
}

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
  id?: string
  label: string
  field?: string
  points: {
    x: number
    y: number
  }[]
  samples?: {
    x: number
    value: Cell
  }[]
}

export function transformResults(results: QueryResponse[], options: PanelOptions): QueryResponse[] {
  const hidden = new Set(options.hiddenFields)
  const order = (options.fieldOrder ?? []).map(
    key => dictionaryValue(options.renameFields, key) || key
  )

  return results.map(result => ({
    ...result,
    columns: result.columns
      .filter(column => !hidden.has(column))
      .map(column => dictionaryValue(options.renameFields, column) || column)
      .sort((a, b) => {
        const first = order.indexOf(a)
        const second = order.indexOf(b)

        return (first < 0 ? 1000 : first) - (second < 0 ? 1000 : second)
      }),
    rows: result.rows.map(row =>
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
  includeValues = false
): TimeSeries[] {
  const groups = new Map<string, TimeSeries>()
  results.forEach((result, resultIndex) =>
    result.rows.forEach((row, index) => {
      const queryIndex = result.queryIndex ?? resultIndex
      const queryCount = result.queryCount ?? results.length
      const timestamp = row._time ?? row.time
      const x = typeof timestamp === 'string' ? Date.parse(timestamp) : index

      if (!Number.isFinite(x)) {
        return
      }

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
        const template = appearance.displayName || displayName || alias
        const label =
          template
            ?.replace(/\$\{__field\.labels\.([^}]+)\}/g, (_match, name: string) =>
              String(row[name] ?? '')
            )
            .replaceAll('${__field.name}', String(row._field ?? key)) || identity

        if (!groups.has(identity) && groups.size < 24) {
          groups.set(identity, {
            id: identity,
            label,
            field: String(row._field ?? key),
            points: [],
            ...(includeValues ? { samples: [] } : {})
          })
        }

        const series = groups.get(identity)

        if (typeof value === 'number' && Number.isFinite(value)) {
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

export function toValueSeries(results: QueryResponse[], options: PanelOptions) {
  return buildSeries(results, options.displayName, options, true)
}

export function reduceDisplayValue(series: TimeSeries, reducer: PanelOptions['reducer']): Cell {
  if (reducer === 'last' && series.samples) {
    return series.samples.at(-1)?.value ?? null
  }

  if (reducer === 'lastNotNull' && series.samples) {
    return series.samples.findLast(sample => sample.value !== null)?.value ?? null
  }

  if (reducer !== 'count' && !series.points.length) {
    return null
  }

  return reduceValues(series, reducer)
}

export function reduceValues(series: TimeSeries, reducer: PanelOptions['reducer']) {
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

/** Keep small numeric ticks readable without changing metric, table or tooltip precision. */
export function formatAxisMetric(value: number, options: PanelOptions) {
  const magnitude = Math.abs(value * (options.unit === 'percentRatio' ? 100 : 1))
  const decimals =
    magnitude > 0 && magnitude < 10 ** -options.decimals
      ? Math.min(20, Math.ceil(-Math.log10(magnitude)) + 1)
      : options.decimals

  return formatMetric(value === 0 ? 0 : value, {
    ...options,
    decimals
  })
}

export function formatMetric(value: Cell | undefined, options: PanelOptions) {
  const mapping = findValueMapping(value, options.valueMappings)

  if (mapping?.text !== undefined) {
    return mapping.text
  }

  if (typeof value !== 'number') {
    return value === null || value === undefined ? 'No value' : String(value)
  }

  const fixed = (number: number) =>
    number.toLocaleString('en', { maximumFractionDigits: options.decimals })

  if (options.unit.startsWith('suffix:')) {
    return fixed(value) + ' ' + options.unit.slice(7)
  }

  if (options.unit.startsWith('prefix:')) {
    return options.unit.slice(7) + fixed(value)
  }

  if (options.unit.startsWith('currency:')) {
    try {
      return new Intl.NumberFormat('en', {
        style: 'currency',
        currency: options.unit.slice(9),
        maximumFractionDigits: options.decimals
      }).format(value)
    } catch {
      return fixed(value)
    }
  }

  if (
    ['dateTimeAsIso', 'dateTimeAsUS', 'dateTimeAsSystem', 'dateTimeAsIsoNoDate'].includes(
      options.unit
    )
  ) {
    const date = new Date(value)

    if (!Number.isFinite(date.getTime())) {
      return fixed(value)
    }

    return options.unit === 'dateTimeAsIso'
      ? date.toISOString()
      : options.unit === 'dateTimeAsIsoNoDate'
        ? formatTime(date)
        : formatDateTime(date)
  }

  if (options.unit === 'short') {
    const scale =
      value === 0 ? 0 : Math.max(0, Math.min(4, Math.floor(Math.log10(Math.abs(value)) / 3)))

    return fixed(value / 1000 ** scale) + ['', ' K', ' M', ' B', ' T'][scale]
  }

  if (options.unit === 'dtdhms') {
    const seconds = Math.max(0, Math.floor(value))
    const days = Math.floor(seconds / 86400)

    return (
      (days ? days + 'd ' : '')
      + Math.floor((seconds % 86400) / 3600)
      + 'h '
      + Math.floor((seconds % 3600) / 60)
      + 'm'
    )
  }

  if (options.unit === 'bits' || options.unit === 'bps') {
    const scale =
      value === 0 ? 0 : Math.max(0, Math.min(4, Math.floor(Math.log10(Math.abs(value)) / 3)))

    return (
      fixed(value / 1000 ** scale)
      + ' '
      + ['', 'k', 'M', 'G', 'T'][scale]
      + (options.unit === 'bps' ? 'bit/s' : 'bit')
    )
  }

  if (['bytes', 'decimalBytes', 'bytesPerSecond', 'binBps'].includes(options.unit)) {
    const base = ['decimalBytes', 'bytesPerSecond'].includes(options.unit) ? 1000 : 1024
    const scale =
      value === 0
        ? 0
        : Math.min(4, Math.max(0, Math.floor(Math.log(Math.abs(value)) / Math.log(base))))

    return (
      fixed(value / base ** scale)
      + ' '
      + (base === 1000 ? ['B', 'kB', 'MB', 'GB', 'TB'] : ['B', 'KiB', 'MiB', 'GiB', 'TiB'])[scale]
      + (['bytesPerSecond', 'binBps'].includes(options.unit) ? '/s' : '')
    )
  }

  if (options.unit === 'percentRatio') {
    return fixed(value * 100) + '%'
  }

  const suffixes: Record<string, string> = {
    none: '',
    string: '',
    percent: '%',
    gigabytes: ' GiB',
    seconds: ' s',
    milliseconds: ' ms',
    celsius: ' °C',
    fahrenheit: ' °F',
    kelvin: ' K',
    requests: ' req/s',
    hertz: ' Hz',
    kwatt: ' kW',
    watt: ' W',
    volt: ' V',
    amp: ' A',
    rpm: ' RPM',
    ns: ' ns',
    µs: ' µs',
    m: ' min',
    h: ' h',
    d: ' d',
    kbytes: ' KiB',
    mbytes: ' MiB',
    tbytes: ' TiB',
    decgbytes: ' GB',
    decmbytes: ' MB',
    deckbytes: ' kB',
    KBs: ' kB/s',
    MBs: ' MB/s',
    GBs: ' GB/s',
    Kbits: ' kbit/s',
    Mbits: ' Mbit/s',
    Gbits: ' Gbit/s',
    ops: ' ops/s',
    req: ' req',
    packets: ' packets'
  }
  const suffix = suffixes[options.unit] ?? (options.unit ? ' ' + options.unit : '')

  return fixed(value) + suffix
}

export function metricPercentage(value: number, options: PanelOptions) {
  const min = options.min ?? 0
  const max = options.max ?? (options.unit === 'percentRatio' ? 1 : 100)

  return ((value - min) / (max - min || 1)) * 100
}

export function metricColor(value: unknown, options: PanelOptions, useMappings = true) {
  const mapping = useMappings ? findValueMapping(value, options.valueMappings) : undefined

  if (mapping?.color) {
    return mapping.color
  }

  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return options.color
  }

  if (options.colorMode === 'fixed') {
    return options.color
  }

  const comparable =
    options.thresholdMode === 'percentage' ? metricPercentage(value, options) : value
  const threshold = [...options.thresholds]
    .sort((a, b) => a.value - b.value)
    .filter(item => comparable >= item.value)
    .at(-1)

  return threshold?.color ?? options.color
}

export function formatTableCell(key: string, value: unknown, options: PanelOptions) {
  const mapping = findValueMapping(value, fieldMetricOptions(key, options).valueMappings)

  if (mapping?.text !== undefined) {
    return mapping.text
  }

  if (
    typeof value === 'string'
    && /^(?:_time|time)$/i.test(key)
    && Number.isFinite(Date.parse(value))
  ) {
    return formatDateTime(value)
  }

  if (typeof value !== 'number') {
    return value === null || value === undefined ? '—' : String(value)
  }

  return formatMetric(value, fieldMetricOptions(key, options))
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

export function fieldAppearance(field: string | undefined, options: PanelOptions) {
  const name = field ?? ''
  const original = Object.entries(options.renameFields).find(([, renamed]) => renamed === name)?.[0]

  return (
    dictionaryValue(options.fieldOptions, name)
    ?? (original ? dictionaryValue(options.fieldOptions, original) : undefined)
    ?? {}
  )
}

export function fieldMetricOptions(field: string | undefined, options: PanelOptions): PanelOptions {
  const appearance = fieldAppearance(field, options)
  const defined = Object.fromEntries(
    Object.entries(appearance).filter(([, value]) => value !== undefined)
  )

  return {
    ...options,
    ...defined,
    valueMappings: appearance.valueMappings ?? options.valueMappings,
    colorMode: appearance.color ? 'fixed' : options.colorMode,
    unit:
      appearance.unit
      || (field ? dictionaryValue(options.fieldUnits, field) : undefined)
      || options.unit
  }
}

export function seriesColor(item: TimeSeries, index: number, options: PanelOptions) {
  const override =
    fieldAppearance(item.field, options).color
    ?? dictionaryValue(options.fieldOptions, item.label)?.color

  if (override) {
    return override
  }

  if (options.colorMode === 'fixed') {
    return options.color
  }

  if (options.colorMode === 'thresholds') {
    return metricColor(reduceValues(item, options.reducer), options, false)
  }

  const palette = options.palette ?? chartPalette

  return options.palette
    ? palette[index % palette.length]!
    : index === 0
      ? options.color
      : palette[index % palette.length]!
}
