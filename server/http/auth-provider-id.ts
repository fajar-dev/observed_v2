import { getRouterParam, createError } from 'h3'
import type { H3Event } from 'h3'
import { authProviderIdSchema } from '#shared/domain/auth-provider'

export function authProviderId(event: H3Event) {
  const result = authProviderIdSchema.safeParse(getRouterParam(event, 'id'))

  if (!result.success) {
    throw createError({ statusCode: 404 })
  }

  return result.data
}
