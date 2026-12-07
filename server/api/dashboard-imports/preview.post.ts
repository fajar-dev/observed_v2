import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'
import { validateBody } from '~~/server/http/request-validation'
import { importSchema } from '#shared/domain/dashboard'

export default defineApplicationHandler(async event =>
  getApplication().dashboards.importDashboard(await validateBody(event, importSchema))
)
