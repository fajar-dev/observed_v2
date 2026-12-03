import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'
import { validateBody } from '~~/server/http/request-validation'
import { variableResolutionSchema } from '#shared/domain/variable'

export default defineApplicationHandler(async event =>
  getApplication().dashboards.resolveVariables(await validateBody(event, variableResolutionSchema))
)
