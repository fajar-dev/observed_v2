import { selectedAlertHooks } from '#shared/domain/alert-hook'
import type { AlertEvaluation, AlertRule } from '#shared/domain/alert-rule'
import type { AlertDeliveryAccess, AlertDeliveryTarget } from '~~/server/domain/ports'
import { formatAlertNotification } from './format-alert-notification'

/** Track successful destinations independently; recovery goes only to destinations that received firing. */
export async function deliverAlertNotifications(
  rule: AlertRule & { notifiedTargets?: string[] },
  evaluation: AlertEvaluation,
  sourceName: string,
  hooks: AlertDeliveryAccess,
  timeZone = 'UTC'
) {
  const previous = new Set(rule.notifiedTargets ?? [])
  let failed = 0
  const targets: AlertDeliveryTarget[] = []

  // Resolve each channel independently so a configuration failure cannot block the other channel.
  for (const selected of selectedAlertHooks(rule.delivery)) {
    try {
      targets.push(
        ...(await hooks.targets(
          selected.type === 'email'
            ? {
                method: 'email',
                emailHookId: selected.id
              }
            : {
                method: 'telegram',
                telegramHookId: selected.id
              }
        ))
      )
    } catch {
      failed++
    }
  }

  const active = new Set(targets.map(target => target.key))
  const notified = new Set([...previous].filter(key => active.has(key)))
  const firing = evaluation.state === 'firing'
  const pending = targets.filter(target => firing !== notified.has(target.key))

  for (let offset = 0; offset < pending.length; offset += 4) {
    const batch = pending.slice(offset, offset + 4)
    const outcomes = await Promise.allSettled(
      batch.map(target =>
        hooks.send(
          target,
          formatAlertNotification(rule, evaluation, sourceName, {
            timeZone,
            channel: target.type,
            ...(target.type === 'email' ? { recipient: target.recipient } : {})
          })
        )
      )
    )
    outcomes.forEach((outcome, index) => {
      if (outcome.status === 'rejected') {
        failed++

        return
      }

      if (firing) {
        notified.add(batch[index]!.key)
      } else {
        notified.delete(batch[index]!.key)
      }
    })
  }

  // Keep unresolved receipts so a temporary hook lookup failure cannot lose pending recovery.
  for (const key of previous) {
    if (!active.has(key) && failed) {
      notified.add(key)
    }
  }

  return {
    notifiedTargets: [...notified],
    ...(failed
      ? {
          deliveryError:
            'Some alert deliveries failed. Successful destinations will not be sent again. Check Alert Hooks in Configuration.'
        }
      : {})
  }
}
