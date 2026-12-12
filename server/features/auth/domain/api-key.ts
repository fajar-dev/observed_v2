import type { ExternalActivityActor } from '#shared/domain/activity'

export interface ApiKeyVerifier {
  readonly queryOwner: string
  verify(credential: string): boolean
}

export function isApiKeyCredential(value: string) {
  return value.length >= 32 && value.length <= 256 && !/[^A-Za-z0-9._~-]/.test(value)
}

export type ExternalPrincipal = {
  actor: ExternalActivityActor
  queryOwner: string
}
