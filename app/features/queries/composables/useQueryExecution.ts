import { readQueryStream } from '../infrastructure/read-query-stream'
import { queryOverviewType } from '#shared/transport/query-stream'
import { queryScheduler } from '../application/query-scheduler'
import type { QueryRequest, QueryResponse } from '#shared/domain/query'

export function useQueryExecution() {
  const apiRequest = useApiRequest()

  return (
    input: QueryRequest,
    signal?: AbortSignal,
    onProgress?: (result: QueryResponse) => void,
    previousResultId?: string
  ) =>
    queryScheduler.run(
      async () =>
        readQueryStream(
          await apiRequest<ReadableStream<Uint8Array>>('queries', {
            method: 'POST',
            body: {
              ...input,
              previousResultId
            },
            signal,
            headers: { Accept: queryOverviewType },
            responseType: 'stream'
          }),
          signal,
          onProgress
        ),
      signal
    )
}
