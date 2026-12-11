import type {
  AuthProviderInput,
  AuthProviderSummary,
  AuthProviderOption
} from '#shared/domain/auth-provider'
import type { CollectionQuery, Page } from '#shared/domain/collection'

export type ProviderRecord = Omit<AuthProviderSummary, 'updatedAt' | 'callbackUrl' | 'name'> & {
  revision: string
  identityScope: string
  auditId: string
  settingsCiphertext: string
  updatedAt: string
}
export interface AuthProviderRepository {
  list(query: CollectionQuery): Promise<Page<Omit<AuthProviderSummary, 'callbackUrl'>>>
  enabled(): Promise<ProviderRecord[]>
  get(id: string): Promise<ProviderRecord | undefined>
  save(
    record: ProviderRecord,
    identityScope: string,
    expectedRevision?: string
  ): Promise<ProviderRecord>
}
export type ProviderConfiguration = AuthProviderInput & {
  id: AuthProviderOption['id']
  revision: string
  identityScope: string
  publicUrl: string
}
export interface ExpiringAuthStore {
  put(key: string, value: string, expiresAt: Date): Promise<boolean>
  get(key: string): Promise<string | null>
  consume(key: string): Promise<string | null>
  remove(key: string): Promise<string | null>
}
