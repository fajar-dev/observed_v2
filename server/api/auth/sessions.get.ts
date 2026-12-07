import { readCollectionQuery } from '~~/server/http/collection-query'
import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'
import { requirePrincipal } from '~~/server/http/authentication'

export default defineApplicationHandler((event) => {
  const { user, sessionId } = requirePrincipal(event)

  return getApplication().catalog.page('sessions', readCollectionQuery(event), {
    userId: user.id,
    sessionId
  })
})
