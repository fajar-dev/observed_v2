import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'
import { accessToken } from '~~/server/http/authentication'
import { getHeader, handleCors } from 'h3'
import { isPublicApiRoute } from '~~/server/http/access-policy'

export default defineApplicationHandler(async (event) => {
  const pathname = getRequestURL(event).pathname

  // Nuxt Icon serves bundled public assets here, including on sign-in and documentation pages.
  if (!pathname.startsWith('/api/') || /^\/api\/_nuxt_icon\/[a-z0-9-]+\.json$/.test(pathname)) {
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

  const path = pathname.slice('/api/'.length).replace(/\/$/, '')

  const apiKey = getHeader(event, 'x-api-key')

  if (apiKey !== undefined) {
    const services = getApplication()

    try {
      event.context.externalPrincipal = await services.apiKey.authenticate(apiKey)
    } catch (error) {
      if ((error as { statusCode?: number }).statusCode === 401) {
        setResponseHeader(event, 'WWW-Authenticate', 'ApiKey realm="Observed"')
      }

      throw error
    }

    services.httpAccess.assertApiKeyRoute(path, method)

    return
  }

  if (isPublicApiRoute(path, method)) {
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

  getApplication().httpAccess.assertRoute(principal.user, path, method)
})
