import { Readable } from 'node:stream'
import type { H3Event } from 'h3'
import type { QueryResultRequest } from '#shared/domain/query'
import type { QueryPresentationService } from '~~/server/features/queries/application/query-presentation.service'
import { sendQueryResponse } from './query-response'

/** HTTP cancellation, download headers and streams stay outside query application services. */
export async function sendStoredQueryResult(
  event: H3Event,
  service: QueryPresentationService,
  owner: string,
  id: string,
  input: QueryResultRequest
) {
  if (input.format === 'csv') {
    await service.page(owner, id, 1, 1)
    setHeader(event, 'Content-Type', 'text/csv; charset=utf-8')
    setHeader(event, 'Content-Disposition', 'attachment; filename="query-results.csv"')
    const controller = new AbortController()
    const abort = () => controller.abort()
    event.node.res.once('close', abort)

    async function* chunks() {
      try {
        yield* service.csv(owner, id, controller.signal)
      } finally {
        event.node.res.removeListener('close', abort)
      }
    }

    return sendStream(event, Readable.from(chunks()))
  }

  const controller = new AbortController()
  const abort = () => controller.abort()
  event.node.res.once('close', abort)

  try {
    const result =
      input.from && input.to
        ? await service.viewport(
            owner,
            id,
            Date.parse(input.from),
            Date.parse(input.to),
            controller.signal
          )
        : await service.page(owner, id, input.page, input.limit)

    return sendQueryResponse(event, result)
  } catch (error) {
    if (!controller.signal.aborted) {
      throw error
    }
  } finally {
    event.node.res.removeListener('close', abort)
  }
}
