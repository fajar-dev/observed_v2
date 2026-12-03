import type { DataSource } from '#shared/domain/data-source'
import type { SmtpAccount, SmtpAccountOption } from '#shared/domain/smtp-account'

export const useDataSources = () => useResourceCollection<DataSource>('data-sources')
export const useSmtpAccounts = () => useResourceCollection<SmtpAccount>('smtp-accounts')

export const useSmtpAccountOptions = () =>
  useResourceCollection<SmtpAccountOption>('smtp-accounts/options')
