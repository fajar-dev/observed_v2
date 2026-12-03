import { ApplicationError } from '~~/server/domain/application-error'
import type { EmailTransport, EmailMessage, SecretVault } from '~~/server/domain/ports'
import type { ResourceStore } from '~~/server/domain/resource-repository'
import type { StoredSmtpAccount, StoredEntity } from '~~/server/domain/resources'
import type { SmtpAccountInput, SmtpAccount } from '#shared/domain/smtp-account'

function publicAccount({ ciphertext, ...value }: StoredEntity<StoredSmtpAccount>): SmtpAccount {
  return {
    ...value,
    hasPassword: Boolean(ciphertext)
  }
}

export class SmtpAccountService {
  constructor(
    private readonly repository: ResourceStore<'smtpAccounts'>,
    private readonly vault: SecretVault,
    private readonly transport: EmailTransport
  ) {}

  async list() {
    return (await this.repository.list('smtpAccounts')).map(publicAccount)
  }

  async save(input: SmtpAccountInput, id?: string) {
    const { password, ...settings } = input
    const previous = id ? await this.repository.get('smtpAccounts', id) : undefined
    const ciphertext = settings.username
      ? password
        ? this.vault.encrypt(password)
        : previous?.ciphertext
      : undefined

    if (settings.username && !ciphertext) {
      throw new ApplicationError({
        statusCode: 422,
        statusMessage: 'Enter the SMTP account password'
      })
    }

    const value = {
      ...settings,
      ciphertext
    }

    return publicAccount(
      id
        ? await this.repository.update(
            'smtpAccounts',
            id,
            value,
            settings.username ? [] : ['ciphertext']
          )
        : await this.repository.create('smtpAccounts', value)
    )
  }

  private async credentials(id: string): Promise<SmtpAccountInput> {
    const { ciphertext, ...settings } = await this.repository.get('smtpAccounts', id)

    return {
      ...settings,
      ...(ciphertext ? { password: this.vault.decrypt(ciphertext) } : {})
    }
  }

  async send(id: string, recipient: string, message: EmailMessage) {
    await this.transport.send(await this.credentials(id), recipient, message)
  }

  async verify(id: string) {
    await this.transport.verify(await this.credentials(id))
  }

  async deleteAccount(id: string) {
    if (await this.repository.isReferenced('smtpAccounts', id)) {
      throw new ApplicationError({
        statusCode: 409,
        statusMessage: 'Remove this SMTP account from its alert rules before deleting it'
      })
    }

    await this.repository.delete('smtpAccounts', id)
  }
}
