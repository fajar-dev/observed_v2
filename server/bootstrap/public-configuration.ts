import type { PublicConfiguration } from '#shared/domain/application-config'
import { readTimeZone } from './time-zone'

/** Available before database initialization and administrator setup. */
export function readPublicConfiguration(
  environment: NodeJS.ProcessEnv = process.env
): PublicConfiguration {
  return {
    company: environment.APP_COMPANY?.trim() || 'AMTI',
    timeZone: readTimeZone(environment)
  }
}
