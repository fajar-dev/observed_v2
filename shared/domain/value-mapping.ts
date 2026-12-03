import { z } from 'zod'

const display = {
  text: z.string().max(500).optional(),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional()
}
export const valueMappingSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('value'),
    value: z.union([z.number().finite(), z.string().max(500), z.boolean()]),
    ...display
  }),
  z
    .object({
      type: z.literal('range'),
      from: z.number().finite().nullable().default(null),
      to: z.number().finite().nullable().default(null),
      ...display
    })
    .superRefine((value, context) => {
      if (value.from !== null && value.to !== null && value.from > value.to) {
        context.addIssue({
          code: 'custom',
          path: ['to'],
          message: 'The upper bound must be greater than or equal to the lower bound.'
        })
      }
    }),
  z.object({
    type: z.literal('null'),
    ...display
  })
])
export const valueMappingsSchema = z.array(valueMappingSchema).max(100)
export type ValueMapping = z.infer<typeof valueMappingSchema>
