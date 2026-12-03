import type { QueryRequest, QueryResponse } from '#shared/domain/query'
import type { QueryResult } from '../domain/query-result'
import { apiErrorMessage } from '~/core/http/api-error'

type ExecuteQuery = (input: QueryRequest, signal: AbortSignal) => Promise<QueryResponse>
export type QueryBatch = {
  results: QueryResult[]
  failures: string[]
}

/** Owns request cancellation independently of Vue and never relabels surviving queries. */
export class QueryRunner {
  private controller?: AbortController

  private generation = 0

  constructor(private readonly execute: ExecuteQuery) {}

  cancel() {
    this.generation++
    this.controller?.abort()
    this.controller = undefined
  }

  async run(inputs: QueryRequest[]): Promise<QueryBatch | undefined> {
    this.cancel()

    if (!inputs.length) {
      return {
        results: [],
        failures: []
      }
    }

    const current = this.generation
    const controller = new AbortController()
    this.controller = controller
    const responses = await Promise.allSettled(
      inputs.map(input => this.execute(input, controller.signal))
    )

    if (current !== this.generation) {
      return undefined
    }

    this.controller = undefined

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
          ? [`Query ${String.fromCharCode(65 + index)} · ${apiErrorMessage(response.reason)}`]
          : []
      )
    }
  }
}
