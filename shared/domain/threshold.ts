import { z } from 'zod'

export const thresholdRuleSchema = z.object({
  value: z.number().finite(),
  operator: z.enum(['gt', 'gte', 'lt', 'lte']).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/)
})
export const thresholdRulesSchema = z
  .array(thresholdRuleSchema)
  .max(10)
  .refine(
    items =>
      new Set(items.map(item => `${item.operator ?? 'gte'}:${item.value}`)).size === items.length,
    'Each threshold needs a unique comparison and value.'
  )
  .default([])
export const thresholdDisplaySchema = z.enum(['off', 'lines', 'segments', 'both'])
export const thresholdSettingsSchema = z
  .object({
    color: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/)
      .default('#356f9f'),
    colorMode: z.enum(['fixed', 'thresholds']).default('thresholds'),
    thresholdMode: z.enum(['absolute', 'percentage']).default('absolute'),
    thresholds: thresholdRulesSchema,
    thresholdDisplay: thresholdDisplaySchema.optional(),
    thresholdLineStyle: z.enum(['solid', 'dashed', 'dotted']).optional(),
    thresholdShowLabels: z.boolean().optional(),
    min: z.number().finite().optional(),
    max: z.number().finite().optional(),
    unit: z.string().max(80).optional(),
    decimals: z.number().int().min(0).max(8).optional(),
    reducer: z.enum(['last', 'lastNotNull', 'mean', 'min', 'max', 'sum', 'count']).optional()
  })
  .refine(value => value.min === undefined || value.max === undefined || value.min < value.max, {
    path: ['max'],
    message: 'Maximum must be greater than minimum.'
  })
export type ThresholdRule = z.infer<typeof thresholdRuleSchema>
export type ThresholdSettings = z.infer<typeof thresholdSettingsSchema>
