import { assertOptionsQuery } from '~~/server/http/collection-query'
import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'

export default defineApplicationHandler((event) => {
  assertOptionsQuery(event)

  return getApplication().catalog.options('hookOptions')
})
