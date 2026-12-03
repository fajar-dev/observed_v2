import type { AuthUser } from '#shared/domain/auth'
import { ApplicationError } from '~~/server/domain/application-error'

export type UserRow = {
  id: string
  email: string
  name: string
  role: AuthUser['role']
  enabled: boolean
  realtime_alert_toasts: boolean
  mfa_enabled: boolean
  password_hash: string | null
  created_at: Date
  last_sign_in_at: Date | null
}
export const mapUser = (row: UserRow): AuthUser => ({
  id: row.id,
  email: row.email,
  name: row.name,
  role: row.role,
  enabled: row.enabled,
  realtimeAlertToasts: row.realtime_alert_toasts,
  hasPassword: !!row.password_hash,
  mfaEnabled: row.mfa_enabled,
  createdAt: row.created_at.toISOString(),
  lastSignInAt: row.last_sign_in_at?.toISOString() ?? null
})
export const conflict = (message: string) =>
  new ApplicationError({
    statusCode: 409,
    statusMessage: message
  })
