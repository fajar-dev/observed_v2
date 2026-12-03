import type { QueryResponse } from '../domain/query'

export function durationLabel(seconds: number) {
  if (seconds < 60) {
    return Math.floor(seconds) + 's'
  }

  if (seconds < 3600) {
    return Math.floor(seconds / 60) + 'm ' + Math.floor(seconds % 60) + 's'
  }

  if (seconds < 86400) {
    return Math.floor(seconds / 3600) + 'h ' + Math.floor((seconds % 3600) / 60) + 'm'
  }

  return Math.floor(seconds / 86400) + 'd ' + Math.floor((seconds % 86400) / 3600) + 'h'
}

/** Use sample timestamps, never query completion time or aggregate window boundaries. */
export function latestReading(
  result: QueryResponse,
  selection: {
    timestampField?: string
    field?: string
  },
  now: number
) {
  let latest: number | null = null
  let invalid = false
  let hasReadingField = false

  for (const row of result.rows) {
    const keys = selection.field
      ? [selection.field]
      : '_value' in row
        ? ['_value']
        : Object.keys(row)
    const excluded = [
      'time',
      '_time',
      'timestamp',
      '_start',
      '_stop',
      'table',
      'result',
      selection.timestampField
    ]
    const candidateKeys = keys.filter(key => key in row && !excluded.includes(key))
    hasReadingField ||= candidateKeys.some(key => row[key] === null || typeof row[key] === 'number')
    invalid ||= candidateKeys.some(
      key => typeof row[key] === 'number' && !Number.isFinite(row[key])
    )
    const usable = candidateKeys.some(
      key => typeof row[key] === 'number' && Number.isFinite(row[key])
    )

    if (!usable) {
      continue
    }

    const raw = selection.timestampField
      ? row[selection.timestampField]
      : (row._time ?? row.time ?? row.timestamp)
    const time =
      typeof raw === 'string' && /T.*(?:Z|[+-]\d{2}:\d{2})$/.test(raw) ? Date.parse(raw) : NaN

    if (!Number.isFinite(time) || time > now + 1000) {
      invalid = true
      continue
    }

    latest = latest === null ? time : Math.max(latest, time)
  }

  return {
    latest,
    invalid: invalid || (result.rows.length > 0 && !hasReadingField)
  }
}
