import { decodeQueryBatch } from './query-stream'
import type { QueryResponse } from '../domain/query'

export interface QueryBlock {
  bytes: Uint8Array
  count: number
}
const stores = new WeakMap<QueryResponse['rows'], QueryBlock[]>()

/** Keep exact protobuf blocks; materialize at most one small batch for indexed reads. */
export function streamedQueryRows(blocks: QueryBlock[]): QueryResponse['rows'] {
  const offsets: number[] = []
  let total = 0

  for (const block of blocks) {
    offsets.push(total)
    total += block.count
  }

  let cached = -1
  let rows: QueryResponse['rows'] = []
  const target: QueryResponse['rows'] = []
  const locate = (index: number) => {
    let low = 0
    let high = offsets.length - 1

    while (low < high) {
      const mid = Math.ceil((low + high) / 2)

      if (offsets[mid]! <= index) {
        low = mid
      } else {
        high = mid - 1
      }
    }

    if (cached !== low) {
      rows = decodeQueryBatch(blocks[low]!.bytes).rows
      cached = low
    }

    return rows[index - offsets[low]!]
  }

  const numeric = (key: PropertyKey) => typeof key === 'string' && /^(0|[1-9]\d*)$/.test(key)
  const proxy = new Proxy(target, {
    get(array, key, receiver) {
      if (key === 'length') {
        return total
      }

      if (numeric(key)) {
        const index = Number(key)

        return index < total ? locate(index) : undefined
      }

      return Reflect.get(array, key, receiver)
    },
    has(array, key) {
      return numeric(key) ? Number(key) < total : Reflect.has(array, key)
    }
  })
  stores.set(proxy, blocks)

  return proxy
}

export function queryRowBlocks(rows: QueryResponse['rows']) {
  return stores.get(rows)
}
