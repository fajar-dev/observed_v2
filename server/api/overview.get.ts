import { getQuery, createError } from 'h3'
import { overviewQuerySchema } from '#shared/domain/catalog'
import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'

export default defineApplicationHandler((event) => {
  const parsed = overviewQuerySchema.safeParse(getQuery(event))

  if (!parsed.success) {
    throw createError({
      statusCode: 422,
      statusMessage: 'Invalid overview query parameters'
    })
  }

  return getApplication().catalog.overview(parsed.data.recent)
})
