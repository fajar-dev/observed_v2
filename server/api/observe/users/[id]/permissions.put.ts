import { userPermissionsSchema } from '#shared/domain/permissions'
import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'
import { resourceId, validateBody } from '~~/server/http/request-validation'

export default defineApplicationHandler(async event =>
  getApplication().permissions.save(
    resourceId(event),
    await validateBody(event, userPermissionsSchema)
  )
)
