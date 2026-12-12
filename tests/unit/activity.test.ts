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
    action: 'update' as const,
    route: '/api/dashboards/:id',
    resourceId: id,
    method: 'PUT'
  })
  expect(describeActivity('/api/auth/sign-in', 'POST')?.action).toBe('signIn')
  expect(describeActivity('/api/auth/notification-preferences', 'PUT')?.area).toBe('account')
  expect(describeActivity('/api/alert-rules/' + id + '/evaluate', 'POST')).toBeUndefined()

  for (const path of [
    '/health',
    '/sign-in',
    '/api/auth/refresh',
    '/api/auth/session',
    '/api/notifications/stream',
    '/api/data-sources/options',
    '/api/auth/sso/secret-token/callback',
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
    action: 'update' as const,
    changes: [
      {
        field: 'name',
        before: 'Before',
        after: 'After',
        redacted: false
      }
    ],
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

test('activity policy excludes non-mutating traffic for every method and keeps actual changes', () => {
  for (const method of ['GET', 'POST', 'PUT', 'DELETE', 'PATCH']) {
    for (const path of [
      '/api/queries',
      '/api/variables/resolve',
      '/api/overview',
      '/api/activity-logs',
      '/api/activity-logs/events',
      '/api/auth/refresh',
      '/api/auth/sign-out',
      '/api/dashboard-imports/preview',
      '/api/alert-rules/preview',
      '/api/data-sources/' + id + '/test',
      '/api/dashboards/' + id + '/diagnostics'
    ]) {
      expect(describeActivity(path, method)).toBeUndefined()
    }
  }

  for (const root of [
    'dashboards',
    'alert-rules',
    'data-sources',
    'alert-hooks',
    'users',
    'dashboard-folders'
  ]) {
    expect(describeActivity('/api/' + root, 'POST')?.action).toBe('create')
    expect(describeActivity('/api/' + root + '/' + id, 'PUT')?.action).toBe('update')
    expect(describeActivity('/api/' + root + '/' + id, 'DELETE')?.action).toBe('delete')
    expect(describeActivity('/api/' + root + '/' + id, 'GET')).toBeUndefined()
  }
})

test('dashboard and alert lifecycle commands retain content roles and enter activity capture', () => {
  const id = '10b5db67-8448-4e9d-9f2b-83354317aaf0'

  for (const root of ['dashboards', 'alert-rules']) {
    for (const [suffix, method] of [
      ['restore', 'POST'],
      ['permanent', 'DELETE']
    ]) {
      const path = root + '/' + id + '/' + suffix
      expect(isAllowed('admin', path, method)).toBe(true)
      expect(isAllowed('editor', path, method)).toBe(true)
      expect(isAllowed('viewer', path, method)).toBe(false)
      expect(describeActivity('/api/' + path, method)?.area).toBe(
        root === 'dashboards' ? 'dashboard' : 'alert'
      )
    }
  }
})
