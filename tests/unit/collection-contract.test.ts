import { expect, test } from 'bun:test'
import { collectionPage, collectionQuerySchema } from '~~/shared/domain/collection'

test('collection parameters are bounded, typed, trimmed and reject malformed pagination', () => {
  expect(collectionQuerySchema.parse({})).toMatchObject({
    lifecycle: 'active',
    q: '',
    page: 1,
    limit: 10,
    sort: 'updated',
    order: 'desc'
  })
  expect(
    collectionQuerySchema.parse({
      q: ' strain ',
      page: '3',
      limit: '10'
    })
  ).toMatchObject({
    q: 'strain',
    page: 3,
    limit: 10
  })

  for (const value of [
    { page: 0 },
    { page: '-1' },
    { limit: '101' },
    { limit: '1.5' },
    { limit: ['25', '100'] },
    { page: 'Infinity' },
    { sort: 'query' },
    { order: 'random' },
    { unknown: true },
    { lifecycle: 'all' },
    { lifecycle: ['active', 'deleted'] },
    { ids: 'invalid' }
  ]) {
    expect(collectionQuerySchema.safeParse(value).success).toBe(false)
  }
})
test('page metadata counts the complete filtered result rather than the visible items', () => {
  expect(
    collectionPage(['one'], 51, {
      page: 3,
      limit: 25
    })
  ).toEqual({
    items: ['one'],
    pagination: {
      page: 3,
      limit: 25,
      total: 51,
      totalPages: 3
    }
  })
  expect(
    collectionPage([], 0, {
      page: 1,
      limit: 25
    }).pagination.totalPages
  ).toBe(0)
})
