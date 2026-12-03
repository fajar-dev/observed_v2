import { canCreateResource } from '#shared/domain/permissions'
import { defineApplicationHandler } from '~~/server/http/application-handler'
import { getApplication } from '~~/server/bootstrap/application'
import { requirePrincipal } from '~~/server/http/authentication'

export default defineApplicationHandler(async (event) => {
  const accounts = await getApplication().smtpAccounts.list()
  const user = requirePrincipal(event).user

  if (user.role === 'admin') {
    return accounts.map(({ id, name }) => ({
      id,
      name
    }))
  }

  const ids = new Set(
    (await getApplication().permissions.alerts(user)).flatMap(rule =>
      rule.smtpAccountId ? [rule.smtpAccountId] : []
    )
  )

  return accounts
    .filter(account => canCreateResource(user, 'alerts') || ids.has(account.id))
    .map(({ id, name }) => ({
      id,
      name
    }))
})
