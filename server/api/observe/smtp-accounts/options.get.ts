import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'

export default defineApplicationHandler(async () =>
  (await getApplication().smtpAccounts.list()).map(({ id, name }) => ({
    id,
    name
  }))
)
