import { z } from 'zod'
import { emailAddressSchema } from './smtp-account'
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
  smtpAccountId: z.uuid().nullable().default(null),
  emailRecipients: z
    .array(emailAddressSchema)
    .max(50)
    .default([])
    .refine(values => new Set(values).size === values.length, 'Use each email address only once.'),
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

  if (value.emailRecipients.length && !value.smtpAccountId) {
    context.addIssue({
      code: 'custom',
      path: ['smtpAccountId'],
      message: 'Select an SMTP account to send email notifications.'
    })
  }

  if (value.smtpAccountId && !value.emailRecipients.length) {
    context.addIssue({
      code: 'custom',
      path: ['emailRecipients'],
      message: 'Add at least one recipient or turn off email delivery.'
    })
  }
})

export const alertPreviewSchema = alertRuleFields
  .omit({
    name: true,
    enabled: true,
    emailRecipients: true,
    smtpAccountId: true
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
  createdBy?: string
  evaluation?: AlertEvaluation
  notifiedRecipients?: string[]
  notificationFiring?: boolean
  pendingSince?: string | null
  evaluationHistory?: AlertEvaluation[]
}
