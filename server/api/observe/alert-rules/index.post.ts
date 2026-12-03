import { requirePrincipal } from '~~/server/http/authentication'
import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'
import { validateBody } from '~~/server/http/request-validation'
import { alertRuleSchema } from '#shared/domain/alert-rule'

export default defineApplicationHandler(async (event) => {
  const input = await validateBody(event, alertRuleSchema)

  return getApplication().alerts.saveAlert(input, undefined, requirePrincipal(event).user.id)
})
