import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'
import { validateBody } from '~~/server/http/request-validation'
import { alertPreviewSchema } from '#shared/domain/alert-rule'

export default defineApplicationHandler(async (event) => {
  const input = await validateBody(event, alertPreviewSchema)

  return getApplication().alerts.previewAlert(input)
})
