import { LatestRequest } from '~/shared/application/latest-request'
import type { QueryRequest, QueryResponse } from '#shared/domain/query'
import type { QueryResult } from '../domain/query-result'

type ExecuteQuery = (
  input: QueryRequest,
  signal: AbortSignal,
  progress?: (value: QueryResponse) => void,
  previousResultId?: string
) => Promise<QueryResponse>
export type QueryBatch = {
  results: QueryResult[]
  failures: string[]
}

/** Owns request cancellation independently of Vue and never relabels surviving queries. */
export class QueryRunner {
  private readonly request = new LatestRequest()

  constructor(
    private readonly execute: ExecuteQuery,
    private readonly describeFailure: (failure: unknown) => string = failure =>
      failure instanceof Error ? failure.message : 'The query could not be completed.'
  ) {}

  cancel() {
    this.request.cancel()
  }

  run(
    inputs: QueryRequest[],
    progress?: (value: QueryResult) => void,
    previousResults?: QueryResult[]
  ): Promise<QueryBatch | undefined> {
    return this.request.run(async (signal) => {
      const responses = await Promise.allSettled(
        inputs.map((input, queryIndex) =>
          this.execute(
            input,
            signal,
            (value) => {
              if (!signal.aborted) {
                progress?.({
                  ...value,
                  queryIndex,
                  queryCount: inputs.length
                })
              }
            },
            previousResults?.find(result => result.queryIndex === queryIndex)?.overview?.snapshotId
          )
        )
      )

      return {
        results: responses.flatMap((response, queryIndex) =>
          response.status === 'fulfilled'
            ? [
                {
                  ...response.value,
                  queryIndex,
                  queryCount: inputs.length
                }
              ]
            : []
        ),
        failures: responses.flatMap((response, index) =>
          response.status === 'rejected'
            ? [
                `Query ${String.fromCharCode(65 + index)} · ${this.describeFailure(response.reason)}`
              ]
            : []
        )
      }
    })
  }
}
