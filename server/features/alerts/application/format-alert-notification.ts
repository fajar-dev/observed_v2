import { durationLabel } from '#shared/utils/data-availability'
import { renderAlertEmail } from './alert-email-template'
import { product } from '#shared/config/product'
import type { AlertEvaluation, AlertRuleInput } from '#shared/domain/alert-rule'
import type { AlertMessage } from '~~/server/domain/ports'

const operators = {
  gt: '>',
  gte: '≥',
  lt: '<',
  lte: '≤'
} as const
const numbers = new Intl.NumberFormat('en', { maximumSignificantDigits: 6 })
const singleLine = (value: string) => value.replace(/\s+/g, ' ').trim()

/** Channel-specific alert content. User-controlled values are never inserted as raw HTML or headers. */
export function formatAlertNotification(
  rule: Pick<
    AlertRuleInput,
    'name' | 'summary' | 'severity' | 'operator' | 'threshold' | 'condition' | 'noDataFor'
  >,
  evaluation: Pick<AlertEvaluation, 'state' | 'value' | 'time' | 'lastSeen'>,
  sourceName: string,
  options: {
    example?: boolean
    timeZone?: string
    recipient?: string
    channel?: 'email' | 'telegram'
  } = {}
): AlertMessage {
  const firing = evaluation.state === 'firing'
  const status = firing ? 'Firing' : 'Recovered'
  const title = singleLine(rule.name)
  const noData = rule.condition === 'no_data'
  const description = noData
    ? firing
      ? 'Sensor readings are missing for the configured monitoring window.'
      : 'Sensor readings are available again for this monitoring rule.'
    : firing
      ? 'The configured sensor alert condition is active.'
      : 'The configured sensor alert condition is no longer met.'
  const valueLabel = noData ? 'Data age' : 'Current value'
  const conditionLabel = noData ? 'No data for' : 'Threshold'
  const value = noData
    ? evaluation.value === null
      ? 'No readings'
      : durationLabel(evaluation.value)
    : evaluation.value === null
      ? '—'
      : numbers.format(evaluation.value)
  const threshold = noData
    ? durationLabel(rule.noDataFor!)
    : `${operators[rule.operator]} ${numbers.format(rule.threshold)}`
  const source = singleLine(sourceName)
  const timeZone = options.timeZone ?? 'UTC'

  function formatInstant(instant: string) {
    const date = new Date(instant)
    const day = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    }).format(date)
    const time = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23'
    }).format(date)

    return `${day}, ${time} ${timeZone}`
  }

  const eventTime = formatInstant(evaluation.time)
  const severity = rule.severity
    ? rule.severity[0]!.toUpperCase() + rule.severity.slice(1)
    : undefined
  const summary = rule.summary?.trim() || undefined
  const rows = [
    ['Alert', title],
    ['Data source', source],
    [valueLabel, value],
    [conditionLabel, threshold],
    ...(noData
      ? [
          [
            'Last reading',
            evaluation.lastSeen
              ? formatInstant(evaluation.lastSeen)
              : 'No readings in the check window'
          ]
        ]
      : []),
    ['Event time', eventTime],
    ...(severity ? [['Severity', severity]] : [])
  ]
  const example = options.example === true
  const recipient = options.recipient ? singleLine(options.recipient) : undefined
  const delivery = recipient
    ? `Sent to ${recipient} by ${product.name}.`
    : `Sent by ${product.name}.`

  return {
    subject: `[${product.name}] ${example ? '[TEST] ' : ''}${status}: ${title}`,
    text: [
      `${status} · ${product.name}`,
      description,
      '',
      ...rows.map(([label, value]) => `${label}: ${value}`),
      ...(summary ? ['', 'Summary:', summary] : []),
      '',
      delivery,
      options.channel === 'telegram'
        ? 'Automated SHMS monitoring notification.'
        : 'This is an automated SHMS monitoring notification. Please do not reply to this email.'
    ].join('\n'),
    html:
      options.channel === 'telegram'
        ? ''
        : renderAlertEmail({
            brand: product.name,
            logoUrl: product.emailLogo,
            recipient,
            status,
            title,
            description,
            value,
            valueLabel,
            conditionLabel,
            threshold,
            source,
            eventTime,
            severity,
            summary,
            example
          })
  }
}
