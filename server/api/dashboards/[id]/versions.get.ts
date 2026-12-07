import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'
import { resourceId } from '~~/server/http/request-validation'
import { readCollectionQuery } from '~~/server/http/collection-query'

export default defineApplicationHandler(event =>
  getApplication().catalog.page('versions', readCollectionQuery(event), {
    dashboardId: resourceId(event)
  })
)
