import { expect, test } from 'bun:test'
import { overviewQuerySchema, recentDashboardIdsSchema } from '~~/shared/domain/catalog'

const first = '11111111-1111-4111-8111-111111111111'
const second = '22222222-2222-4222-8222-222222222222'

test('overview accepts bounded visit order without duplicate IDs', () => {
  expect(overviewQuerySchema.parse({})).toEqual({ recent: [] })
  expect(overviewQuerySchema.parse({ recent: [second, first, second].join(',') })).toEqual({
    recent: [second, first]
  })

  for (const input of [
    { recent: 'bad' },
    { recent: [first, second] },
    { other: '' },
    { recent: Array(21).fill(first).join(',') }
  ]) {
    expect(overviewQuerySchema.safeParse(input).success).toBe(false)
  }

  expect(recentDashboardIdsSchema.safeParse(['invalid']).success).toBe(false)
})
