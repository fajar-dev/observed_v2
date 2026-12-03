import { resolve } from 'node:path'
import { readTimeZone } from './time-zone'
import type { LogLevel, LoggingConfiguration } from '~~/server/domain/logging'

export function readLoggingConfiguration(
  environment: NodeJS.ProcessEnv = process.env
): LoggingConfiguration {
  const enabled = environment.OBSERVE_LOG_ENABLED === 'true'
  const defaults: LoggingConfiguration = {
    enabled,
    directory: resolve(environment.OBSERVE_LOG_DIR || 'logs'),
    level: 'info',
    retentionDays: 30,
    timeZone: 'UTC'
  }

  if (!enabled) {
    return defaults
  }

  const level = environment.OBSERVE_LOG_LEVEL || 'info'
  const retentionDays = Number(environment.OBSERVE_LOG_RETENTION_DAYS ?? '30')

  if (!['debug', 'info', 'warn', 'error'].includes(level)) {
    throw new Error('OBSERVE_LOG_LEVEL must be debug, info, warn or error.')
  }

  if (!Number.isInteger(retentionDays) || retentionDays < 0 || retentionDays > 3650) {
    throw new Error('OBSERVE_LOG_RETENTION_DAYS must be an integer from 0 to 3650.')
  }

  return {
    ...defaults,
    level: level as LogLevel,
    retentionDays,
    timeZone: readTimeZone(environment)
  }
}
