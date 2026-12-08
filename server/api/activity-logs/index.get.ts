import { createError, getQuery } from 'h3'
import { activityQuerySchema } from '#shared/domain/activity'
import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'

export default defineApplicationHandler((event) => {
  const parsed = activityQuerySchema.safeParse(getQuery(event))

  if (!parsed.success) {
    throw createError({
      statusCode: 422,
      statusMessage: 'Invalid activity query parameters'
    })
  }

  return getApplication().activity.page(parsed.data)
})
