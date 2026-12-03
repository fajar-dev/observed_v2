/** Bounded query capacity; rendering budgets do not change these original result rows. */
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
