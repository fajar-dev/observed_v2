import { requirePrincipal } from '~~/server/http/authentication'
import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'
import { validateBody } from '~~/server/http/request-validation'
import { dashboardSchema } from '#shared/domain/dashboard'

export default defineApplicationHandler(async (event) => {
  const input = await validateBody(event, dashboardSchema)

  return getApplication().dashboards.saveDashboard(
    input,
    undefined,
    requirePrincipal(event).user.id
  )
})
