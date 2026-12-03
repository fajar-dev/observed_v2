import type { AlertRule } from '#shared/domain/alert-rule'

const alertStates = {
  firing: {
    label: 'Firing',
    color: 'error'
  },
  error: {
    label: 'Error',
    color: 'error'
  },
  no_data: {
    label: 'No data',
    color: 'warning'
  },
  pending: {
    label: 'Pending',
    color: 'warning'
  },
  unevaluated: {
    label: 'Not evaluated',
    color: 'neutral'
  },
  normal: {
    label: 'Normal',
    color: 'success'
  },
  paused: {
    label: 'Paused',
    color: 'neutral'
  }
} as const

export function alertPresentation(rule: Pick<AlertRule, 'enabled' | 'evaluation'>) {
  const state = !rule.enabled ? 'paused' : (rule.evaluation?.state ?? 'unevaluated')

  return {
    ...alertStates[state],
    state
  }
}

export const alertStateOptions = [
  {
    label: 'All states',
    value: 'all'
  },
  ...Object.entries(alertStates).map(([value, presentation]) => ({
    label: presentation.label,
    value
  }))
]
