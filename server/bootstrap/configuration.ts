import { readApplicationUrl } from './application-url'
import { isApiKeyCredential } from '~~/server/features/auth/domain/api-key'
import { readQueryLimits } from './query-limits'
import type { QueryLimits } from '#shared/config/query-limits'
import { readPublicConfiguration } from './public-configuration'
import { ApplicationError } from '~~/server/domain/application-error'

export type ApplicationConfiguration = {
  publicUrl: string
  company: string
  databaseUrl: string
  apiKey: string
  secretKey: string
  environment: NodeJS.ProcessEnv
  queryLimits: QueryLimits
  timeZone: string
}
export function readApplicationConfiguration(
  environment: NodeJS.ProcessEnv = process.env
): ApplicationConfiguration {
  const apiKey = environment.APP_API_KEY || ''

  if (apiKey && !isApiKeyCredential(apiKey)) {
    throw new ApplicationError({
      statusCode: 503,
      statusMessage:
        'Set APP_API_KEY to 32–256 URL-safe characters, or leave it empty to disable external API access'
    })
  }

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
    publicUrl: readApplicationUrl(environment),
    ...readPublicConfiguration(environment),
    queryLimits: readQueryLimits(environment),
    databaseUrl,
    apiKey,
    secretKey,
    environment: { ...environment }
  }
}
