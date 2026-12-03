import type { AlertRule } from '#shared/domain/alert-rule'

const alertStates = {
  firing: {
    label: 'Firing',
    color: 'error',
    icon: 'i-lucide-bell-ring',
    message: 'Threshold condition met',
    priority: 0
  },
  error: {
    label: 'Error',
    color: 'error',
    icon: 'i-lucide-circle-alert',
    message: 'Query could not be evaluated',
    priority: 1
  },
  no_data: {
    label: 'No data',
    color: 'warning',
    icon: 'i-lucide-unplug',
    message: 'No numeric readings returned',
    priority: 2
  },
  pending: {
    label: 'Pending',
    color: 'warning',
    icon: 'i-lucide-clock-3',
    message: 'Waiting for the pending period',
    priority: 3
  },
  unevaluated: {
    label: 'Not evaluated',
    color: 'neutral',
    icon: 'i-lucide-clock-3',
    message: 'Waiting for the first evaluation',
    priority: 4
  },
  normal: {
    label: 'Normal',
    color: 'success',
    icon: 'i-lucide-circle-check',
    message: 'Within the configured threshold',
    priority: 5
  },
  paused: {
    label: 'Paused',
    color: 'neutral',
    icon: 'i-lucide-pause',
    message: 'Evaluation is paused',
    priority: 6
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
