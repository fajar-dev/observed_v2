import { expect, test } from 'bun:test'
import { activityChanges } from '~~/server/features/activity/domain/activity-mutations'
import { ActivityCapture } from '~~/server/features/activity/infrastructure/activity-capture'
import type { ActivityMutation } from '~~/server/features/activity/domain/activity-mutations'

const id = '11111111-1111-4111-8111-111111111111'

test('field changes preserve before/after, nested sensor settings, null/zero/false and hide private values', () => {
  const before = {
    name: 'Old',
    enabled: true,
    panels: [
      {
        id,
        title: 'Strain',
        options: { decimals: 2 }
      }
    ],
    password: 'old-private',
    queries: [{ query: 'PRIVATE-FLUX' }],
    updatedAt: 'old'
  }
  const after = {
    name: 'New',
    enabled: false,
    panels: [
      {
        id,
        title: 'Strain B',
        options: { decimals: 0 }
      }
    ],
    password: 'new-private',
    queries: [{ query: 'PRIVATE-FLUX-NEW' }],
    updatedAt: 'new'
  }
  const changes = activityChanges(before, after)
  expect(changes).toContainEqual({
    field: 'name',
    before: 'Old',
    after: 'New',
    redacted: false
  })
  expect(changes).toContainEqual({
    field: 'enabled',
    before: true,
    after: false,
    redacted: false
  })
  expect(changes).toContainEqual({
    field: `panels[${id}].options.decimals`,
    before: 2,
    after: 0,
    redacted: false
  })
  expect(changes.filter(change => change.redacted).map(change => change.field)).toEqual([
    'password',
    'queries'
  ])
  expect(JSON.stringify(changes)).not.toContain('private')
  expect(JSON.stringify(changes)).not.toContain('PRIVATE-FLUX')
  expect(changes.some(change => change.field === 'updatedAt')).toBe(false)
  expect(activityChanges({ name: 'Old' }, undefined)).toEqual([
    {
      field: 'name',
      before: 'Old',
      after: null,
      redacted: false
    }
  ])
  expect(activityChanges(undefined, { name: 'New' })).toEqual([
    {
      field: 'name',
      before: null,
      after: 'New',
      redacted: false
    }
  ])
})

test('request mutation scopes isolate concurrent users, ignore background activity and no-op writes', async () => {
  const capture = new ActivityCapture()
  const first: ActivityMutation[] = []
  const second: ActivityMutation[] = []
  capture.record('dashboard', id, undefined, { name: 'Background' })
  await Promise.all([
    capture.run(first, async () => {
      await new Promise(resolve => setTimeout(resolve, 5))
      capture.record('dashboard', id, { name: 'A' }, { name: 'B' })
      capture.record(
        'dashboard',
        id,
        {
          name: 'B',
          revision: 1
        },
        {
          name: 'B',
          revision: 2
        }
      )
    }),
    capture.run(second, async () => {
      capture.record('folder', id, undefined, { name: 'Folder' })
    })
  ])
  expect(first).toHaveLength(1)
  expect(second).toHaveLength(1)
  expect(first[0]!.changes[0]!.after).toBe('B')
  expect(second[0]!.action).toBe('create')
  expect(capture.active).toBe(false)
})
