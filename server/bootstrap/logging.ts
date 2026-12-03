import { DailyFileLogger } from '~~/server/platform/logging/daily-file-logger'
import { readLoggingConfiguration } from './logging-configuration'

let logger: DailyFileLogger | undefined

export function getApplicationLogger(environment: NodeJS.ProcessEnv = process.env) {
  return (logger ??= new DailyFileLogger(readLoggingConfiguration(environment)))
}
