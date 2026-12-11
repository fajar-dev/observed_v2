import { expect, test } from 'bun:test'
import { queryTableRange } from '~~/app/features/queries/domain/table-window'

test('table windows cover scroll positions and both ends without rendering the complete result', () => {
  for (const total of [0, 1, 100, 10000, 259200000]) {
    const height = 32
    const viewport = 480
    const maximum = Math.max(0, Math.min(total * height, 8000000) + 32 - viewport)

    for (const scroll of [0, 128, maximum / 2, maximum]) {
      const range = queryTableRange(total, scroll, viewport, height, 32)
      expect(range.start).toBeGreaterThanOrEqual(0)
      expect(range.end).toBeLessThanOrEqual(total)
      expect(range.end - range.start).toBeLessThanOrEqual(31)
      expect(range.before + range.after + (range.end - range.start) * height).toBe(
        Math.min(total * height, 8000000)
      )

      if (scroll === 0) {
        expect(range.start).toBe(0)
      }

      if (scroll === maximum) {
        expect(range.end).toBe(total)
      }
    }
  }

  expect(queryTableRange(1000, 65, 480, 32).before).toBe(0)
  expect(queryTableRange(1000, 400, 480, 32).before).toBe(128)
})
