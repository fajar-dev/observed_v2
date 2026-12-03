import type { AlertNotificationInput } from '../domain/notification'
import { durationLabel } from './data-availability'

const operators = {
  gt: '>',
  gte: '≥',
  lt: '<',
  lte: '≤'
} as const
const number = (value: number | null) =>
  value === null ? '—' : new Intl.NumberFormat('en', { maximumSignificantDigits: 6 }).format(value)

/** One presentation for inbox and realtime toasts, including older threshold events. */
export function notificationCondition(
  item: Pick<AlertNotificationInput, 'condition' | 'value' | 'threshold' | 'operator'>
) {
  return item.condition === 'no_data'
    ? {
        valueLabel: 'Data age',
        value: item.value === null ? 'No readings' : durationLabel(item.value),
        conditionLabel: 'No data for',
        condition: durationLabel(item.threshold)
      }
    : {
        valueLabel: 'Current value',
        value: number(item.value),
        conditionLabel: 'Threshold',
        condition: operators[item.operator] + ' ' + number(item.threshold)
      }
}
