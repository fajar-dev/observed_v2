import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'
import { validateBody } from '~~/server/http/request-validation'
import { folderSchema } from '#shared/domain/dashboard'

export default defineApplicationHandler(async event =>
  getApplication().dashboards.createFolder(await validateBody(event, folderSchema))
)
