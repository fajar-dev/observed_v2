import type { QueryBatch } from '#shared/transport/query-stream'

export interface QueryResultHandle {
  id: string
}
export interface QueryResultStore {
  create(owner: string): Promise<QueryResultHandle>
  append(id: string, batch: QueryBatch): Promise<QueryBatch>
  retain(
    target: string,
    source: string,
    owner: string,
    from: number,
    to: number,
    includeFrom: boolean,
    includeTo: boolean,
    signal?: AbortSignal,
    canSummarize?: (from: number, to: number) => boolean
  ): AsyncIterable<QueryBatch>
  complete(id: string): Promise<void>
  discard(id: string): Promise<void>
  read(id: string, owner: string, offset: number, limit: number): Promise<QueryBatch>
  scan(id: string, owner: string, signal?: AbortSignal): AsyncIterable<QueryBatch>
  close(): Promise<void>
}
