import type { SmtpAccount, SmtpAccountOption } from '#shared/domain/smtp-account'

export const useSmtpAccounts = () => useResourceCollection<SmtpAccount>('smtp-accounts')
export const useSmtpAccountOptions = () =>
  useResourceCollection<SmtpAccountOption>('smtp-accounts/options')
