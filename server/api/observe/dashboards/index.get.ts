import { requirePrincipal } from '~~/server/http/authentication'
import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'

export default defineApplicationHandler(event =>
  getApplication().permissions.dashboards(requirePrincipal(event).user)
)
