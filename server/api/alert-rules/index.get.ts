import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'
import { readCollectionQuery } from '~~/server/http/collection-query'

export default defineApplicationHandler(event =>
  getApplication().catalog.page(
    'alertRules',
    readCollectionQuery(event, ['state', 'enabled', 'lifecycle'])
  )
)
