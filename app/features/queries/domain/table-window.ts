export interface QueryTableRange {
  start: number
  end: number
  before: number
  after: number
}

/** Keep both rendered rows and native browser scroll height bounded, even for dense month ranges. */
export function queryTableRange(
  total: number,
  scroll: number,
  viewport: number,
  rowHeight: number,
  header = 0
): QueryTableRange {
  const height = Math.max(1, rowHeight)
  const visible = Math.max(1, Math.ceil(viewport / height))
  const count = Math.max(0, Math.floor(total))
  const bodyHeight = Math.min(count * height, 8_000_000)
  const available = Math.max(0, viewport - header)
  const position = Math.max(0, Math.min(scroll, bodyHeight + header - viewport))
  const first =
    bodyHeight < count * height
      ? Math.floor((position / Math.max(1, bodyHeight - available)) * Math.max(0, count - visible))
      : Math.floor(position / height)
  const start = Math.max(0, first - 8)
  const end = Math.min(count, first + visible + 8)
  const rendered = (end - start) * height
  const before =
    bodyHeight < count * height
      ? Math.max(0, Math.min(position - (first - start) * height, bodyHeight - rendered))
      : start * height

  return {
    start,
    end,
    before,
    after: Math.max(0, bodyHeight - before - rendered)
  }
}
