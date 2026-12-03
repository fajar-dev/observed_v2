import type { AuthUser } from '#shared/domain/auth'
import type { AccessLevel, ResourceKind } from '#shared/domain/permissions'

export interface ResourceAuthorizer {
  assertResource(user: AuthUser, kind: ResourceKind, id: string, access?: AccessLevel): void
}
