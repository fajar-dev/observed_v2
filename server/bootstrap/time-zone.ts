import { resolveTimeZone } from '#shared/utils/time-zone'

export function readTimeZone(environment: NodeJS.ProcessEnv = process.env) {
  return resolveTimeZone(environment.OBSERVE_TIMEZONE)
}
