import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'
import { resourceId, validateBody } from '~~/server/http/request-validation'
import { dashboardRepairSchema } from '#shared/domain/dashboard'

export default defineApplicationHandler(async event =>
  getApplication().dashboards.repairDashboard(
    resourceId(event),
    await validateBody(event, dashboardRepairSchema)
  )
)
