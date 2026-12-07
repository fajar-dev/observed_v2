import { z } from 'zod'
import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'
import { resourceId } from '~~/server/http/request-validation'

export default defineApplicationHandler((event) => {
  const versionId = z.uuid().safeParse(getRouterParam(event, 'versionId'))

  if (!versionId.success) {
    throw createError({
      statusCode: 422,
      statusMessage: 'Invalid version identifier'
    })
  }

  return getApplication().dashboards.version(resourceId(event), versionId.data)
})
