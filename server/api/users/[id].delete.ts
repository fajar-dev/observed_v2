import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'
import { resourceActorId } from '~~/server/http/authentication'
import { resourceId } from '~~/server/http/request-validation'

export default defineApplicationHandler(async (event) => {
  await getApplication().auth.deleteUser(resourceId(event), resourceActorId(event))

  return { ok: true }
})
