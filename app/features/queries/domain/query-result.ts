import type { QueryResponse } from '#shared/domain/query'

/** Client-side query identity survives partial failure; it is not an API field. */
export type QueryResult = QueryResponse & {
  queryIndex?: number
  queryCount?: number
}
