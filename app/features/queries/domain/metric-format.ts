import type { PanelOptions } from '#shared/domain/panel'
import type { Cell } from '#shared/domain/query'
import { formatDateTime, formatTime } from '~/shared/utils/date-time'
import { findValueMapping } from '#shared/utils/value-mappings'
import { fieldMetricOptions } from './field-appearance'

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
