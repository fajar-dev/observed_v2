import { defaultQueryLimits, maximumQueryRows } from '#shared/config/query-limits'
import type { QueryLimits } from '#shared/config/query-limits'
import { ApplicationError } from '~~/server/domain/application-error'

export function readQueryLimits(environment: NodeJS.ProcessEnv): QueryLimits {
  function integer(name: string, fallback: number, minimum: number, maximum: number) {
    const input = environment[name]?.trim()
    const value = input ? Number(input) : fallback

    if (!Number.isSafeInteger(value) || value < minimum || value > maximum) {
      throw new ApplicationError({
        statusCode: 503,
        statusMessage: `Set ${name} to an integer between ${minimum} and ${maximum}`
      })
    }

    return value
  }

  return {
    rows: integer('OBSERVE_QUERY_MAX_ROWS', defaultQueryLimits.rows, 1000, maximumQueryRows),
    responseMiB: integer('OBSERVE_QUERY_MAX_RESPONSE_MB', defaultQueryLimits.responseMiB, 1, 128),
    timeoutSeconds: integer(
      'OBSERVE_QUERY_TIMEOUT_SECONDS',
      defaultQueryLimits.timeoutSeconds,
      5,
      120
    )
  }
}
