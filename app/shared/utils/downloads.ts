import { queryCsv } from '#shared/utils/query-csv'

export function downloadFile(name: string, content: string, type = 'application/json') {
  downloadBlob(name, new Blob([content], { type }))
}

export function downloadBlob(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function downloadQueryCsv(
  results: import('#shared/domain/query').QueryResponse[],
  name = 'query-results'
) {
  const csv = queryCsv(results)
  downloadFile(name + '.csv', csv, 'text/csv;charset=utf-8')
}
