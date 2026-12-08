import { queryCsv } from '#shared/utils/query-csv'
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

test('CSV exports neutralize formulas in headers and whitespace-prefixed text without changing numeric readings', () => {
  const csv = queryCsv([
    {
      columns: ['=Sensor', 'reading', 'note', 'exact'],
      duration: 0,
      truncated: false,
      rows: [
        {
          '=Sensor': '@SUM(1)',
          'reading': -0.00012,
          'note': '\t =HYPERLINK("https://example.test")',
          'exact': '9007199254740993'
        }
      ]
    }
  ])
  expect(csv.split('\r\n')[0]).toBe('"\'=Sensor","reading","note","exact"')
  expect(csv).toContain('"\'@SUM(1)"')
  expect(csv).toContain('"-0.00012"')
  expect(csv).toContain('"\'\t =HYPERLINK(""https://example.test"")"')
  expect(csv).toContain('"9007199254740993"')
})
