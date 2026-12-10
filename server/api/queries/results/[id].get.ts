import { queryResultRequestSchema } from '#shared/domain/query'
import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'
import { requirePrincipal } from '~~/server/http/authentication'
import { resourceId } from '~~/server/http/request-validation'
import { sendStoredQueryResult } from '~~/server/http/query-result-response'

export default defineApplicationHandler(async (event) => {
  const parsed = queryResultRequestSchema.safeParse(getQuery(event))

  if (!parsed.success) {
    throw createError({
      statusCode: 422,
      statusMessage: 'Invalid query result page or viewport'
    })
  }

  return sendStoredQueryResult(
    event,
    getApplication().queryPresentation,
    requirePrincipal(event).user.id,
    resourceId(event),
    parsed.data
  )
})
