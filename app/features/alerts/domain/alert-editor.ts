import type { AlertRuleInput } from '#shared/domain/alert-rule'

export function createAlertRuleDraft(): AlertRuleInput {
  return {
    name: '',
    condition: 'threshold',
    noDataFor: 300,
    timestampField: '',
    dataSourceId: '',
    query: '',
    range: '15m',
    enabled: true,
    smtpAccountId: null,
    emailRecipients: [],
    field: '',
    operator: 'gt',
    reducer: 'last',
    threshold: 80,
    interval: 60,
    pendingFor: 0,
    severity: 'warning',
    summary: '',
    folder: '',
    muteUntil: null
  }
}
