import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'
import { validateBody } from '~~/server/http/request-validation'
import { alertHookSchema } from '#shared/domain/alert-hook'

export default defineApplicationHandler(async event =>
  getApplication().alertHooks.save(await validateBody(event, alertHookSchema))
)
