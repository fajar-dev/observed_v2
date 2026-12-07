import { getQuery, createError, type H3Event } from 'h3'
import { collectionQuerySchema } from '#shared/domain/collection'

/** Reject repeated, malformed, unsupported and unbounded query parameters. */
export function readCollectionQuery(event: H3Event, filters: string[] = []) {
  const input = getQuery(event)
  const allowed = new Set(['q', 'page', 'limit', 'sort', 'order', ...filters])
  const parsed = collectionQuerySchema.safeParse(input)

  if (!parsed.success || Object.keys(input).some(key => !allowed.has(key))) {
    throw createError({
      statusCode: 422,
      statusMessage: 'Invalid collection query parameters'
    })
  }

  return parsed.data
}

export function assertOptionsQuery(event: H3Event) {
  if (Object.keys(getQuery(event)).length) {
    throw createError({
      statusCode: 422,
      statusMessage: 'Option catalogs do not accept query parameters'
    })
  }
}
