import { expect, test } from 'bun:test'
import { formatRawQueryCell } from '~~/app/features/queries/domain/query-result'

test('query inspection preserves tiny readings, signed values and exact integer strings', () => {
  expect(formatRawQueryCell(0.000000035)).toBe('0.000000035')
  expect(formatRawQueryCell(-0.00012)).toBe('-0.00012')
  expect(formatRawQueryCell(1.2345678901234567)).toBe('1.2345678901234567')
  expect(formatRawQueryCell('9007199254740993')).toBe('9007199254740993')
  expect(formatRawQueryCell(0)).toBe('0')
  expect(formatRawQueryCell(null)).toBe('—')
})
