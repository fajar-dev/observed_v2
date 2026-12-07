import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'
import { validateBody } from '~~/server/http/request-validation'
import { dataSourceSchema } from '#shared/domain/data-source'

export default defineApplicationHandler(async event =>
  getApplication().dataSources.saveSource(await validateBody(event, dataSourceSchema))
)
