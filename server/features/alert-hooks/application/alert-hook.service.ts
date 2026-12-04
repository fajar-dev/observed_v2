import { createHash } from 'node:crypto'
import { selectedAlertHooks } from '#shared/domain/alert-hook'
import type { AlertHook, AlertHookInput, AlertDelivery } from '#shared/domain/alert-hook'
import type {
  AlertDeliveryTarget,
  EmailTransport,
  TelegramTransport,
  AlertMessage,
  SecretVault
} from '~~/server/domain/ports'
import type { ResourceStore } from '~~/server/domain/resource-repository'
import type { StoredAlertHook, StoredEntity } from '~~/server/domain/resources'
import { ApplicationError } from '~~/server/domain/application-error'

function publicHook({ ciphertext, ...value }: StoredEntity<StoredAlertHook>): AlertHook {
  return {
    ...value,
    hasSecret: Boolean(ciphertext)
  }
}

export const deliveryTargetKey = (hookId: string, type: string, recipient: string) =>
  createHash('sha256').update(`${type}:${hookId}:${recipient}`).digest('hex')

export class AlertHookService {
  constructor(
    private readonly repository: ResourceStore<'alertHooks'>,
    private readonly vault: SecretVault,
    private readonly email: EmailTransport,
    private readonly telegram: TelegramTransport
  ) {}

  async list() {
    return (await this.repository.list('alertHooks')).map(publicHook)
  }

  async options() {
    return (await this.list()).map(hook => ({
      id: hook.id,
      name: hook.name,
      type: hook.type,
      recipientCount: hook.type === 'email' ? hook.recipients.length : hook.chatIds.length
    }))
  }

  async save(input: AlertHookInput, id?: string) {
    const previous = id ? await this.repository.get('alertHooks', id) : undefined

    if (previous && previous.type !== input.type) {
      throw new ApplicationError({
        statusCode: 422,
        statusMessage: 'Create a new hook to change the delivery type.'
      })
    }

    const secret = input.type === 'email' ? input.password : input.botToken
    const needsSecret = input.type === 'telegram' || Boolean(input.username)
    const ciphertext = needsSecret
      ? secret
        ? this.vault.encrypt(secret)
        : previous?.ciphertext
      : undefined

    if (needsSecret && !ciphertext) {
      throw new ApplicationError({
        statusCode: 422,
        statusMessage:
          input.type === 'email' ? 'Enter the SMTP password.' : 'Enter the Telegram bot token.'
      })
    }

    // Secrets are stored only in the encrypted column, never in the configuration payload.
    const {
      password: _password,
      botToken: _botToken,
      ...settings
    } = input as AlertHookInput & {
      password?: string
      botToken?: string
    }
    const value = {
      ...settings,
      ciphertext
    }

    return publicHook(
      id
        ? await this.repository.update('alertHooks', id, value, needsSecret ? [] : ['ciphertext'])
        : await this.repository.create('alertHooks', value)
    )
  }

  private async credentials(id: string): Promise<AlertHookInput> {
    const { ciphertext, ...settings } = await this.repository.get('alertHooks', id)
    const secret = ciphertext ? this.vault.decrypt(ciphertext) : undefined

    return settings.type === 'email'
      ? {
          ...settings,
          password: secret
        }
      : {
          ...settings,
          botToken: secret
        }
  }

  async validate(delivery: AlertDelivery) {
    const selectedHooks = selectedAlertHooks(delivery)

    if (!selectedHooks.length) {
      return
    }

    const hooks = await this.options()

    for (const selected of selectedHooks) {
      const hook = hooks.find(hook => hook.id === selected.id && hook.type === selected.type)

      if (!hook?.recipientCount) {
        throw new ApplicationError({
          statusCode: 422,
          statusMessage: `Select an existing ${selected.type} hook with recipients.`
        })
      }
    }
  }

  async targets(delivery: AlertDelivery): Promise<AlertDeliveryTarget[]> {
    const hooks = await this.list()

    return selectedAlertHooks(delivery).flatMap((selected) => {
      const hook = hooks.find(hook => hook.id === selected.id && hook.type === selected.type)

      if (!hook) {
        throw new ApplicationError({
          statusCode: 422,
          statusMessage: 'An alert hook is unavailable.'
        })
      }

      const recipients = hook.type === 'email' ? hook.recipients : hook.chatIds

      return recipients.map(recipient => ({
        hookId: hook.id,
        type: hook.type,
        recipient,
        key: deliveryTargetKey(hook.id, hook.type, recipient)
      }))
    })
  }

  async send(target: AlertDeliveryTarget, message: AlertMessage) {
    const hook = await this.credentials(target.hookId)

    if (hook.type !== target.type) {
      throw new ApplicationError({
        statusCode: 422,
        statusMessage: 'Alert hook type mismatch.'
      })
    }

    if (hook.type === 'email') {
      await this.email.send(hook, target.recipient, message)
    } else {
      await this.telegram.send(hook.botToken!, target.recipient, message.text)
    }
  }

  async verify(id: string) {
    const hook = await this.credentials(id)

    if (hook.type === 'email') {
      await this.email.verify(hook)
    } else {
      await this.telegram.verify(hook.botToken!, hook.chatIds)
    }
  }

  async deleteHook(id: string) {
    if (await this.repository.isReferenced('alertHooks', id)) {
      throw new ApplicationError({
        statusCode: 409,
        statusMessage: 'Remove this hook from its alert rules before deleting it.'
      })
    }

    await this.repository.delete('alertHooks', id)
  }
}
