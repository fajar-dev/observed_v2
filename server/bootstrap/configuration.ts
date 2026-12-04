import { readQueryLimits } from './query-limits'
import type { QueryLimits } from '#shared/config/query-limits'
import { readTimeZone } from './time-zone'
import { ApplicationError } from '~~/server/domain/application-error'

export type ApplicationConfiguration = {
  company: string
  databaseUrl: string
  secretKey: string
  environment: NodeJS.ProcessEnv
  allowOAuthSignup: boolean
  queryLimits: QueryLimits
  timeZone: string
}
export function readApplicationConfiguration(
  environment: NodeJS.ProcessEnv = process.env
): ApplicationConfiguration {
  const databaseUrl = environment.DATABASE_URL
  const secretKey = environment.OBSERVE_SECRET_KEY || ''

  if (!databaseUrl) {
    throw new ApplicationError({
      statusCode: 503,
      statusMessage: 'Configure DATABASE_URL'
    })
  }

  try {
    if (!['postgres:', 'postgresql:'].includes(new URL(databaseUrl).protocol)) {
      throw new Error('Invalid protocol')
    }
  } catch {
    throw new ApplicationError({
      statusCode: 503,
      statusMessage: 'Configure a valid PostgreSQL DATABASE_URL'
    })
  }

  if (Buffer.from(secretKey, 'base64').length !== 32) {
    throw new ApplicationError({
      statusCode: 503,
      statusMessage: 'Set a 32-byte base64 OBSERVE_SECRET_KEY'
    })
  }

  return {
    company: environment.APP_COMPANY?.trim() || 'AMTI',
    timeZone: readTimeZone(environment),
    queryLimits: readQueryLimits(environment),
    databaseUrl,
    secretKey,
    environment: { ...environment },
    allowOAuthSignup: environment.OBSERVE_OAUTH_ALLOW_SIGNUP === 'true'
  }
}
