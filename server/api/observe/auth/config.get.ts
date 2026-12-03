import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'

export default defineApplicationHandler((event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const { auth, oidc } = getApplication()

  return auth.configuration(oidc.enabled())
})
