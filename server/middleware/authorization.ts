import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'
import { accessToken } from '~~/server/http/authentication'
import { handleCors } from 'h3'
import { isPublicAuthRoute } from '~~/server/http/access-policy'

export default defineApplicationHandler(async (event) => {
  const pathname = getRequestURL(event).pathname

  if (!pathname.startsWith('/api/observe/')) {
    return
  }

  setResponseHeader(event, 'Cache-Control', 'no-store')
  const method = getMethod(event)

  if (
    handleCors(event, {
      origin: () => true,
      credentials: true,
      methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowHeaders: '*',
      exposeHeaders: ['WWW-Authenticate']
    })
  ) {
    return
  }

  const path = pathname.slice('/api/observe/'.length).replace(/\/$/, '')

  if (isPublicAuthRoute(path, method)) {
    return
  }

  const token = accessToken(event)

  if (!token) {
    setResponseHeader(event, 'WWW-Authenticate', 'Bearer realm="Observed"')

    throw createError({
      statusCode: 401,
      statusMessage: 'Authentication required'
    })
  }

  const principal = await getApplication()
    .auth.authenticate(token)
    .catch((error: unknown) => {
      if ((error as { statusCode?: number }).statusCode === 401) {
        setResponseHeader(
          event,
          'WWW-Authenticate',
          'Bearer realm="Observed", error="invalid_token"'
        )
      }

      throw error
    })
  event.context.principal = principal

  getApplication().httpPermissions.assertRoute(principal.user, path, method)
})
