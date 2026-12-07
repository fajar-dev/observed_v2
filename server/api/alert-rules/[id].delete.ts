import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'
import { resourceId } from '~~/server/http/request-validation'

export default defineApplicationHandler(async (event) => {
  const id = resourceId(event)

  return getApplication().alerts.deleteAlert(id)
})
