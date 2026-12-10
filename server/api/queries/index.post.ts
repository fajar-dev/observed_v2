import { getHeader } from 'h3'
import { requirePrincipal } from '~~/server/http/authentication'
import { queryOverviewType, queryStreamType } from '#shared/transport/query-stream'
import { sendQueryStream } from '~~/server/http/query-stream-response'
import { sendQueryResponse } from '~~/server/http/query-response'
import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'
import { validateBody } from '~~/server/http/request-validation'
import { displayQuerySchema } from '#shared/domain/query'

export default defineApplicationHandler(async (event) => {
  const { previousResultId, ...input } = await validateBody(event, displayQuerySchema)
  const service = getApplication().dataSources

  if (getHeader(event, 'accept')?.includes(queryOverviewType)) {
    const owner = requirePrincipal(event).user.id

    return sendQueryStream(
      event,
      signal => getApplication().queryPresentation.stream(owner, input, signal, previousResultId),
      queryOverviewType
    )
  }

  if (
    getHeader(event, 'accept')
      ?.split(',')
      .some(value => value.trim().split(';')[0] === queryStreamType)
  ) {
    return sendQueryStream(event, signal => service.streamForDisplay(input, signal))
  }

  return sendQueryResponse(event, await service.queryForDisplay(input))
})
