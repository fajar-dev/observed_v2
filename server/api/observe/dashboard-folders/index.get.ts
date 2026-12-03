import { requirePrincipal } from '~~/server/http/authentication'
import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'

export default defineApplicationHandler(async (event) => {
  const user = requirePrincipal(event).user
  const services = getApplication()
  const folders = await services.dashboards.folders()

  if (user.role === 'admin') {
    return folders
  }

  const records = [
    ...(await services.permissions.dashboards(user)),
    ...(await services.permissions.alerts(user))
  ]

  return folders.filter(folder => records.some(record => record.folder === folder.name))
})
