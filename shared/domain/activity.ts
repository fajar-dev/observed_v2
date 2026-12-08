import { z } from 'zod'
import { collectionQuerySchema } from './collection'
import { roles } from './auth'

export const activityAreas = [
  'authentication',
  'account',
  'dashboard',
  'alert',
  'source',
  'hook',
  'user',
  'folder',
  'query',
  'notification',
  'overview'
] as const
export const activityActorSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  email: z.string(),
  role: z.enum(roles)
})
export const activityEntrySchema = z.object({
  id: z.uuid(),
  occurredAt: z.iso.datetime(),
  actor: activityActorSchema.nullable(),
  area: z.enum(activityAreas),
  action: z.string(),
  resourceId: z.uuid().nullable(),
  method: z.enum(['GET', 'POST', 'PUT', 'DELETE', 'PATCH']),
  route: z.string(),
  status: z.number().int(),
  outcome: z.enum(['success', 'failure'])
})
export type ActivityEntry = z.infer<typeof activityEntrySchema>
export type ActivityInput = Omit<ActivityEntry, 'id' | 'occurredAt' | 'outcome'> & {
  outcome?: ActivityEntry['outcome']
}
export const activityQuerySchema = collectionQuerySchema
  .pick({
    q: true,
    page: true,
    limit: true,
    sort: true,
    order: true
  })
  .extend({
    sort: z.literal('updated').default('updated'),
    area: z.enum(activityAreas).optional(),
    outcome: z.enum(['success', 'failure']).optional(),
    actorId: z.uuid().optional(),
    from: z.iso.datetime({ offset: true }).optional(),
    to: z.iso.datetime({ offset: true }).optional()
  })
  .refine(value => !value.from || !value.to || Date.parse(value.from) <= Date.parse(value.to), {
    message: 'Invalid activity date range'
  })
export type ActivityQuery = z.infer<typeof activityQuerySchema>

export const activityInteractionSchema = z.strictObject({
  action: z.enum(['exportJson', 'exportPng', 'exportSvg', 'exportCsv']),
  resourceId: z.uuid().optional()
})
