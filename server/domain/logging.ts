export type LogLevel = 'debug' | 'info' | 'warn' | 'error'

export interface ApplicationLogger {
  write(level: LogLevel, event: string, data?: Record<string, unknown>): void
}

export type LoggingConfiguration = {
  enabled: boolean
  directory: string
  level: LogLevel
  retentionDays: number
  timeZone: string
}
