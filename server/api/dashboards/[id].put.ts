import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'
import { resourceId, validateBody } from '~~/server/http/request-validation'
import { dashboardSchema } from '#shared/domain/dashboard'

export default defineApplicationHandler(async (event) => {
  const input = await validateBody(event, dashboardSchema)

  return getApplication().dashboards.saveDashboard(input, resourceId(event))
})
