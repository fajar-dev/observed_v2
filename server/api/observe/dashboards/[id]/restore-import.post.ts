import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'
import { resourceId, validateBody } from '~~/server/http/request-validation'
import { z } from 'zod'

export default defineApplicationHandler(async event =>
  getApplication().dashboards.repairDashboard(
    resourceId(event),
    await validateBody(
      event,
      z.strictObject({
        dataSourceId: z.uuid().nullable(),
        restorePanelOptions: z.boolean().optional()
      })
    )
  )
)
