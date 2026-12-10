import {
  decodeQueryBatch,
  QueryFrameReader,
  maximumBrowserQueryBytes
} from '#shared/transport/query-stream'
import type { QueryBlock } from '#shared/transport/query-rows'
import type { QueryResponse } from '#shared/domain/query'

export class QueryStreamDecoder {
  private readonly framer = new QueryFrameReader()

  private previewResult?: QueryResponse

  preview() {
    return this.previewResult
  }

  private count = 0

  private ended = false

  private bytes = 0

  private columns = new Set<string>()

  private result: Omit<QueryResponse, 'rows'> | undefined

  push(chunk: Uint8Array): QueryBlock[] {
    this.bytes += chunk.length

    if (this.bytes > maximumBrowserQueryBytes) {
      throw new Error(
        'Query exceeds the browser memory budget. Select a shorter range or explicitly aggregate the query.'
      )
    }

    const blocks: QueryBlock[] = []

    for (const bytes of this.framer.push(chunk)) {
      if (this.ended) {
        throw new Error('Unexpected data after query completion')
      }

      const batch = decodeQueryBatch(bytes)

      if (batch.error) {
        throw new Error(batch.error)
      }

      for (const column of batch.columns) {
        this.columns.add(column)
      }

      if (batch.replace && batch.overview) {
        if (batch.overview.rowCount < this.count || batch.overview.complete !== !!batch.complete) {
          throw new Error('Invalid progressive query snapshot')
        }

        this.count = batch.overview.rowCount
        this.previewResult = {
          rows: batch.rows,
          columns: batch.columns,
          duration: batch.duration ?? 0,
          timeRange: batch.timeRange,
          truncated: false,
          overview: batch.overview
        }
      }

      if (batch.complete) {
        if ((!batch.replace && batch.rows.length) || batch.rowCount !== this.count) {
          throw new Error('Query stream row count does not match its completion record')
        }

        this.ended = true
        this.result = {
          columns: [...this.columns],
          duration: batch.duration ?? 0,
          truncated: false,
          timeRange: batch.timeRange,
          overview: batch.overview
        }
      } else if (batch.rows.length && !batch.replace) {
        this.count += batch.rows.length
        blocks.push({
          bytes,
          count: batch.rows.length
        })
      }
    }

    return blocks
  }

  finish() {
    this.framer.finish()

    if (!this.ended || !this.result) {
      throw new Error('Query stream ended before completion. No partial result was accepted.')
    }

    return this.result
  }
}
