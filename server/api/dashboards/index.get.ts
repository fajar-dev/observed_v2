import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'
import { readCollectionQuery } from '~~/server/http/collection-query'

export default defineApplicationHandler(event =>
  getApplication().catalog.page('dashboards', readCollectionQuery(event, ['folder', 'lifecycle']))
)
