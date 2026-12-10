import { queryPresentationLimits } from '#shared/config/query-limits'
import type { RollingPolicy } from './rolling-query'

export interface QuerySnapshot {
  owner: string
  identity: string
  start: number
  stop: number
  initialized: number
}
export interface QueryWindowPart {
  from: number
  to: number
  kind: 'source' | 'cache'
}
export interface RollingWindow {
  parts: QueryWindowPart[]
  fetchedFrom: string
}

export function reusableSnapshot(
  snapshot: QuerySnapshot,
  owner: string,
  identity: string,
  start: number,
  stop: number,
  now: number
) {
  return (
    snapshot.owner === owner
    && snapshot.identity === identity
    && start >= snapshot.start
    && stop > snapshot.stop
    && stop - snapshot.stop < stop - start
    && now - snapshot.initialized < queryPresentationLimits.reconciliationIntervalMs
  )
}

/** Re-evaluate partial aggregate edges while retaining only the immutable interior. */
export function rollingWindow(
  start: number,
  stop: number,
  previousStop: number,
  policy: RollingPolicy
): RollingWindow | undefined {
  const interval = policy.intervalMs
  const overlap = Math.max(queryPresentationLimits.overlapMs, interval * 2)
  const tail = Math.max(
    start,
    interval ? Math.floor((previousStop - overlap) / interval) * interval : previousStop - overlap
  )
  const head = interval ? Math.ceil(start / interval) * interval : start

  if (head >= tail) {
    return
  }

  const parts: QueryWindowPart[] = []

  if (interval && head > start) {
    parts.push({
      from: start,
      to: head,
      kind: 'source'
    })
  }

  parts.push(
    {
      from: head,
      to: tail,
      kind: 'cache'
    },
    {
      from: tail,
      to: stop,
      kind: 'source'
    }
  )

  return {
    parts,
    fetchedFrom: new Date(tail).toISOString()
  }
}
