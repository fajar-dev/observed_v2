/** Bounded JSON/internal-query safeguards; the display stream uses record and deadline guards. */
export const defaultQueryLimits = {
  rows: 50_000,
  responseMiB: 32,
  timeoutSeconds: 30
} as const
export const maximumQueryRows = 250_000
export interface QueryLimits {
  rows: number
  responseMiB: number
  timeoutSeconds: number
}

/** Process-local display retention and refresh policy; these never rewrite authored queries. */
export const queryPresentationLimits = {
  publicationIntervalMs: 500,
  overlapMs: 30_000,
  reconciliationIntervalMs: 10 * 60 * 1000,
  snapshotIdentities: 128,
  storageBytes: 1024 * 1024 * 1024,
  snapshotBytes: 256 * 1024 * 1024,
  snapshotTtlMs: 5 * 60 * 1000,
  snapshots: 64,
  sweepIntervalMs: 60_000
} as const
