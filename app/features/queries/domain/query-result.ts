import type { QueryResponse } from '#shared/domain/query'

/** Client-side query identity survives partial failure; it is not an API field. */
export type QueryResult = QueryResponse & {
  queryIndex?: number
  queryCount?: number
}

const rawNumberFormat = new Intl.NumberFormat('en-US', {
  useGrouping: false,
  maximumSignificantDigits: 21
})

/** Inspect source values without panel units, mappings or decimal rounding. */
export function formatRawQueryCell(value: unknown): string {
  if (value === null || value === undefined) {
    return '—'
  }

  return typeof value === 'number' ? rawNumberFormat.format(value) : String(value)
}
