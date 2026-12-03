import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'
import { validateBody } from '~~/server/http/request-validation'
import { querySchema } from '#shared/domain/query'

export default defineApplicationHandler(async event =>
  getApplication().dataSources.query(await validateBody(event, querySchema))
)
