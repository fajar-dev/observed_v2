import type { QueryBatch } from '#shared/transport/query-stream'
import type { VariableResolution, VariableResolutionInput } from '#shared/domain/variable'
import type { DashboardDiagnostic, DashboardDefinition } from '#shared/domain/dashboard'
import type { DataSource, DataSourceInput } from '#shared/domain/data-source'
import type { QueryRequest, QueryResponse } from '#shared/domain/query'
import type { AlertDelivery, EmailHookInput } from '#shared/domain/alert-hook'

export interface SecretVault {
  encrypt(value: string): string
  decrypt(value: string): string
}
export interface QueryExecutionContext {
  interval: string
}
export interface QueryGateway {
  stream?(
    source: DataSourceInput,
    input: Omit<QueryRequest, 'dataSourceId'>,
    signal?: AbortSignal,
    context?: QueryExecutionContext
  ): AsyncIterable<QueryBatch>
  query(source: DataSourceInput, input: Omit<QueryRequest, 'dataSourceId'>): Promise<QueryResponse>
}
export interface DataSourceAccess {
  listSources(): Promise<DataSource[]>
  query(input: QueryRequest): Promise<QueryResponse>
  validateSources(ids: string[]): Promise<void>
}
export type AlertMessage = {
  subject: string
  text: string
  html: string
}
export type AlertDeliveryTarget = {
  key: string
  hookId: string
  type: 'email' | 'telegram'
  recipient: string
}
export interface AlertDeliveryAccess {
  validate(delivery: AlertDelivery): Promise<void>
  targets(delivery: AlertDelivery): Promise<AlertDeliveryTarget[]>
  send(target: AlertDeliveryTarget, message: AlertMessage): Promise<void>
}
export interface TelegramTransport {
  send(token: string, chatId: string, text: string): Promise<void>
  verify(token: string, chatIds: string[]): Promise<void>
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
  send(account: EmailHookInput, recipient: string, message: AlertMessage): Promise<void>
  verify(account: EmailHookInput): Promise<void>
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
