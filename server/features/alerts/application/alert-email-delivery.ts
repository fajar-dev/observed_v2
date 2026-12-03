import type { AlertEvaluation, AlertRule } from '#shared/domain/alert-rule'
import type { EmailAccess } from '~~/server/domain/ports'
import { formatAlertNotification } from './format-alert-notification'

/** One envelope per recipient keeps addresses private and allows precise retry/recovery tracking. */
export async function deliverAlertEmails(
  rule: AlertRule,
  evaluation: AlertEvaluation,
  sourceName: string,
  email: EmailAccess,
  timeZone = 'UTC'
) {
  const recipients = rule.emailRecipients ?? []
  const notified = new Set(
    (rule.notifiedRecipients ?? []).filter(recipient => recipients.includes(recipient))
  )

  if (!rule.smtpAccountId || !recipients.length) {
    return { notifiedRecipients: [] }
  }

  const firing = evaluation.state === 'firing'
  const pending = recipients.filter(recipient => firing !== notified.has(recipient))
  let failed = 0

  for (let offset = 0; offset < pending.length; offset += 4) {
    const batch = pending.slice(offset, offset + 4)
    const outcomes = await Promise.allSettled(
      batch.map(recipient =>
        email.send(
          rule.smtpAccountId!,
          recipient,
          formatAlertNotification(rule, evaluation, sourceName, {
            timeZone,
            recipient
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
        notified.add(batch[index]!)
      } else {
        notified.delete(batch[index]!)
      }
    })
  }

  return {
    notifiedRecipients: recipients.filter(recipient => notified.has(recipient)),
    ...(failed
      ? {
          deliveryError: `Email delivery failed for ${failed} recipient(s). Check SMTP settings in Configuration.`
        }
      : {})
  }
}
