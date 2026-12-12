import { z } from 'zod'
import { collectionQuerySchema } from './collection'
import { roles } from './auth'

export const activityAreas = [
  'authentication',
  'authProvider',
  'account',
  'dashboard',
  'alert',
  'source',
  'hook',
  'user',
  'folder'
] as const
export const activityChangeSchema = z.object({
  field: z.string(),
  before: z.union([z.string(), z.number(), z.boolean(), z.null()]),
  after: z.union([z.string(), z.number(), z.boolean(), z.null()]),
  redacted: z.boolean()
})
export type ActivityChange = z.infer<typeof activityChangeSchema>
export const activityActionSchema = z.enum([
  'signIn',
  'create',
  'update',
  'delete',
  'restore',
  'deletePermanently'
])
export const activityUserActorSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  email: z.string(),
  role: z.enum(roles)
})
export const externalActivityActorSchema = z.object({
  type: z.literal('external'),
  name: z.literal('External System')
})
export type ExternalActivityActor = z.infer<typeof externalActivityActorSchema>
export const activityActorSchema = z.union([activityUserActorSchema, externalActivityActorSchema])
export type ActivityActor = z.infer<typeof activityActorSchema>

export function activityActorEmail(actor: ActivityActor | null | undefined) {
  return actor && 'email' in actor ? actor.email : undefined
}

export const activityEntrySchema = z.object({
  id: z.uuid(),
  occurredAt: z.iso.datetime(),
  actor: activityActorSchema.nullable(),
  area: z.enum(activityAreas),
  action: activityActionSchema,
  changes: z.array(activityChangeSchema).default([]),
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
