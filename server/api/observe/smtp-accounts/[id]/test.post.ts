import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'
import { resourceId } from '~~/server/http/request-validation'

export default defineApplicationHandler(async (event) => {
  await getApplication().smtpAccounts.verify(resourceId(event))

  return { connected: true }
})
