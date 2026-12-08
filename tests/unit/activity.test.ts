import { expect, test } from 'bun:test'
import { activityActorSchema, activityQuerySchema } from '~~/shared/domain/activity'
import { describeActivity } from '~~/server/features/activity/domain/activity-policy'
import { ActivityService } from '~~/server/features/activity/application/activity.service'
import { isAllowed } from '~~/server/http/access-policy'
import type { ActivityEntry } from '~~/shared/domain/activity'

const id = '11111111-1111-4111-8111-111111111111'

test('activity metadata admits known routes without storing unknown path segments or query strings', () => {
  expect(describeActivity('/api/dashboards/' + id, 'PUT')).toEqual({
    area: 'dashboard',
    action: 'update',
    route: '/api/dashboards/:id',
    resourceId: id,
    method: 'PUT'
  })
  expect(describeActivity('/api/auth/sign-in', 'POST')?.action).toBe('signIn')
  expect(describeActivity('/api/auth/notification-preferences', 'PUT')?.area).toBe('notification')
  expect(describeActivity('/api/alert-rules/' + id + '/evaluate', 'POST')?.action).toBe('evaluate')

  for (const path of [
    '/health',
    '/sign-in',
    '/api/auth/refresh',
    '/api/auth/session',
    '/api/notifications/stream',
    '/api/data-sources/options',
    '/api/auth/oauth/secret-token/callback',
    '/api/dashboards/password-here'
  ]) {
    expect(describeActivity(path, 'GET')).toBeUndefined()
  }
})

test('activity actor snapshots omit credential-bearing account fields', () => {
  const actor = activityActorSchema.parse({
    id,
    name: 'Engineer',
    email: 'engineer@example.test',
    role: 'editor',
    password: 'SECRET',
    token: 'SECRET',
    mfaSecret: 'SECRET'
  })
  expect(Object.keys(actor).sort()).toEqual(['email', 'id', 'name', 'role'])
})

test('activity collection accepts bounded literal search and valid date filters only', () => {
  expect(
    activityQuerySchema.parse({
      q: '  100%_  ',
      page: '2',
      limit: '10'
    })
  ).toMatchObject({
    q: '100%_',
    page: 2,
    limit: 10
  })

  for (const input of [
    { limit: '101' },
    { page: '0' },
    { area: 'private' },
    { actorId: 'not-a-uuid' },
    { outcome: ['success', 'failure'] },
    { from: 'today' },
    {
      from: '2026-12-09T00:00:00Z',
      to: '2026-12-08T00:00:00Z'
    },
    { unknown: '' },
    { sort: 'name' }
  ]) {
    expect(activityQuerySchema.safeParse(input).success).toBe(false)
  }
})

test('only administrators can read the cross-account activity log', () => {
  expect(isAllowed('admin', 'activity-logs', 'GET')).toBe(true)

  for (const role of ['viewer', 'editor'] as const) {
    expect(isAllowed(role, 'activity-logs', 'GET')).toBe(false)
  }

  for (const role of ['admin', 'editor', 'viewer'] as const) {
    expect(isAllowed(role, 'activity-logs', 'DELETE')).toBe(false)
  }
})

test('activity service persists failed and successful outcomes with injected time and retained snapshots', async () => {
  const entries: ActivityEntry[] = []
  const service = new ActivityService(
    {
      append: async (entry) => {
        entries.push(entry)
      },
      page: async () => ({
        items: entries,
        pagination: {
          page: 1,
          limit: 25,
          total: entries.length,
          totalPages: 1
        }
      })
    },
    () => new Date('2026-12-08T00:00:00Z')
  )
  const input = {
    actor: {
      id,
      name: 'Engineer',
      email: 'engineer@example.test',
      role: 'editor' as const
    },
    area: 'dashboard' as const,
    action: 'update',
    resourceId: id,
    method: 'PUT' as const,
    route: '/api/dashboards/:id',
    status: 200
  }
  await service.record(input)
  await service.record({
    ...input,
    status: 403
  })
  await service.record({
    ...input,
    area: 'authentication',
    status: 302,
    outcome: 'failure'
  })
  expect(entries.map(entry => entry.outcome)).toEqual(['success', 'failure', 'failure'])
  expect(entries[0]!.occurredAt).toBe('2026-12-08T00:00:00.000Z')
  expect(new Set(entries.map(entry => entry.id)).size).toBe(3)
})
