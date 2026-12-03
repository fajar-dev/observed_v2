import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'
import { validateBody } from '~~/server/http/request-validation'
import { smtpAccountSchema } from '#shared/domain/smtp-account'

export default defineApplicationHandler(async event =>
  getApplication().smtpAccounts.save(await validateBody(event, smtpAccountSchema))
)
