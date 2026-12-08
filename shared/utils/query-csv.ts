import type { QueryResponse } from '../domain/query'

/** Quote source cells and neutralize spreadsheet formulas in both headers and text readings. */
export function queryCsv(results: QueryResponse[]) {
  const columns = [...new Set(results.flatMap(result => result.columns))]
  const quote = (value: unknown) => {
    let text = String(value ?? '')

    if (typeof value === 'string') {
      let start = 0

      while (start < text.length && (text.charCodeAt(start) <= 32 || /\s/u.test(text[start]!))) {
        start++
      }

      if (/^[=+@-]/.test(text.slice(start, start + 1))) {
        text = '\'' + text
      }
    }

    return '"' + text.replaceAll('"', '""') + '"'
  }

  return [
    columns.map(quote).join(','),
    ...results.flatMap(result =>
      result.rows.map(row => columns.map(column => quote(row[column])).join(','))
    )
  ].join('\r\n')
}
