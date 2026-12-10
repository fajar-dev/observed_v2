import type { Cell, QueryResponse } from './query'

export type QueryStatistics = Record<
  'last' | 'lastNotNull' | 'min' | 'max' | 'sum' | 'mean' | 'count',
  number
>
export interface SensorSummary {
  key: string
  field: string
  row: Record<string, Cell>
  statistics: QueryStatistics
  lastAt?: number
  lastNonNullAt?: number
  numericLastAt?: number
  lastValue: Cell
  lastNonNullValue: Cell
}
export interface QueryOverview {
  rowCount: number
  complete: boolean
  series: SensorSummary[]
  snapshotId?: string
  rolling?: {
    mode: 'incremental' | 'full'
    fetchedFrom?: string
    rebased?: boolean
  }
}
export const sensorMetadata = new Set([
  '_time',
  'time',
  '_field',
  '_measurement',
  'result',
  'table',
  '_start',
  '_stop'
])
export function sensorKey(row: Record<string, Cell>, field: string) {
  return JSON.stringify([
    row._measurement ?? '',
    row._field ?? field,
    Object.entries(row)
      .filter(([key, value]) => typeof value === 'string' && !sensorMetadata.has(key))
      .sort(([a], [b]) => a.localeCompare(b))
  ])
}

export type QueryRow = QueryResponse['rows'][number]
