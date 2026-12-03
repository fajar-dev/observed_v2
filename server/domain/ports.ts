import type { VariableResolution, VariableResolutionInput } from '#shared/domain/variable'
import type { DashboardDiagnostic, DashboardDefinition } from '#shared/domain/dashboard'
import type { DataSource, DataSourceInput } from '#shared/domain/data-source'
import type { QueryRequest, QueryResponse } from '#shared/domain/query'
import type { SmtpAccountOption, SmtpAccountInput } from '#shared/domain/smtp-account'

export interface SecretVault {
  encrypt(value: string): string
  decrypt(value: string): string
}
export interface QueryGateway {
  query(source: DataSourceInput, input: Omit<QueryRequest, 'dataSourceId'>): Promise<QueryResponse>
}
export interface DataSourceAccess {
  listSources(): Promise<DataSource[]>
  query(input: QueryRequest): Promise<QueryResponse>
  validateSources(ids: string[]): Promise<void>
}
export type EmailMessage = {
  subject: string
  text: string
  html: string
}
export interface EmailAccess {
  list(): Promise<SmtpAccountOption[]>
  send(id: string, recipient: string, message: EmailMessage): Promise<void>
}
export interface DashboardImporter {
  convert(
    document: unknown,
    source: DataSource | null
  ): {
    dashboard: DashboardDefinition
    warnings: string[]
  }
}
export interface EmailTransport {
  send(account: SmtpAccountInput, recipient: string, message: EmailMessage): Promise<void>
  verify(account: SmtpAccountInput): Promise<void>
}
export interface Clock {
  now(): Date
}
export interface DashboardVariableResolver {
  resolve(input: VariableResolutionInput): Promise<VariableResolution>
}
export interface DashboardChecker {
  check(input: DashboardDefinition): Promise<DashboardDiagnostic>
}
