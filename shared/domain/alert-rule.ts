import { z } from 'zod'
import { alertDeliverySchema } from './alert-hook'
import { name } from './common'
import { querySchema } from './query'
import type { QueryResponse } from './query'

const alertRuleFields = querySchema.extend({
  name,
  condition: z.enum(['threshold', 'no_data']).optional(),
  noDataFor: z.number().int().min(30).max(2592000).optional(),
  timestampField: z.string().trim().max(200).optional(),
  summary: z.string().max(1000).optional(),
  severity: z.enum(['critical', 'warning', 'info']).optional(),
  folder: z.string().max(120).optional(),
  pendingFor: z.number().int().min(0).max(86400).optional(),
  muteUntil: z.iso.datetime().nullable().optional(),
  enabled: z.boolean(),
  delivery: alertDeliverySchema.default({ method: 'in-app' }),
  operator: z.enum(['gt', 'lt', 'gte', 'lte']),
  reducer: z.enum(['last', 'mean', 'min', 'max']),
  field: z.string().trim().max(200).default(''),

  threshold: z.number().finite(),
  interval: z.number().int().min(30).max(86400)
})

export const alertRuleSchema = alertRuleFields.superRefine((value, context) => {
  if (value.condition === 'no_data' && !value.noDataFor) {
    context.addIssue({
      code: 'custom',
      path: ['noDataFor'],
      message: 'Set the duration without data.'
    })
  }
})

export const alertPreviewSchema = alertRuleFields
  .omit({
    name: true,
    enabled: true,
    delivery: true
  })
  .superRefine((value, context) => {
    if (value.condition === 'no_data' && !value.noDataFor) {
      context.addIssue({
        code: 'custom',
        path: ['noDataFor'],
        message: 'Set the duration without data.'
      })
    }
  })

export type AlertRuleInput = z.infer<typeof alertRuleSchema>

export type AlertState = 'pending' | 'normal' | 'firing' | 'no_data' | 'error'

export type AlertEvaluation = {
  state: AlertState
  value: number | null
  time: string
  message?: string
  lastSeen?: string | null
  condition?: 'threshold' | 'no_data'
  deliveryError?: string
}

export type AlertRulePreview = AlertEvaluation & { queryResult: QueryResponse }

export type AlertRule = AlertRuleInput & {
  id: string
  evaluation?: AlertEvaluation
  notificationFiring?: boolean
  pendingSince?: string | null
  evaluationHistory?: AlertEvaluation[]
}
