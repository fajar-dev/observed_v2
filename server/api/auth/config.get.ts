import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'

export default defineApplicationHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const { auth, authProviders, company } = getApplication()

  return {
    ...(await auth.configuration(await authProviders.options())),
    company
  }
})
