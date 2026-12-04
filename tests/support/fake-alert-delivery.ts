import type { AlertDeliveryAccess, AlertMessage } from '~~/server/domain/ports'
import { selectedAlertHooks } from '#shared/domain/alert-hook'
import { deliveryTargetKey } from '~~/server/features/alert-hooks/application/alert-hook.service'

export function fakeAlertDelivery(
  recipients: string[] = [],
  send: (hookId: string, recipient: string, message: AlertMessage) => Promise<void> = async () => {}
): AlertDeliveryAccess {
  return {
    validate: async () => {},
    targets: async delivery =>
      selectedAlertHooks(delivery).flatMap(hook =>
        recipients.map(recipient => ({
          key: deliveryTargetKey(hook.id, hook.type, recipient),
          hookId: hook.id,
          type: hook.type,
          recipient
        }))
      ),
    send: (target, message) => send(target.hookId, target.recipient, message)
  }
}
