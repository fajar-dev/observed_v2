import { defineApplicationHandler } from '~~/server/http/application-handler'
import { setupSchema } from '#shared/domain/auth'
import { getApplication } from '~~/server/bootstrap/application'
import { validateBody } from '~~/server/http/request-validation'
import { clientIp, writeSession } from '~~/server/http/authentication'

export default defineApplicationHandler(async (event) => {
  const { auth } = getApplication()
  await auth.assertSetupOpen()
  const input = await validateBody(event, setupSchema)

  return writeSession(
    event,
    await auth.setup(input, clientIp(event), getHeader(event, 'user-agent') || 'Unknown browser')
  )
})
