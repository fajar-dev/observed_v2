import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'
import { requireAuthProvider } from '~~/server/http/authentication'
import { providerCallbackPath } from '#shared/domain/auth-provider'

export default defineApplicationHandler(async (event) => {
  const app = getApplication()
  const provider = await app.authProviders.active(requireAuthProvider(event), 'saml')
  setResponseHeader(event, 'Content-Type', 'application/samlmetadata+xml; charset=utf-8')

  return app.saml.metadata(provider, provider.publicUrl + providerCallbackPath(provider))
})
