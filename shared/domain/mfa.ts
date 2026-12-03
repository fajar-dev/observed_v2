import { z } from 'zod'

export const authenticatorCodeSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/, 'Enter a 6-digit code.')
export const mfaProofSchema = z
  .string()
  .trim()
  .max(64)
  .refine(
    value => /^\d{6}$/.test(value) || /^[a-f0-9]{5}(?:-?[a-f0-9]{5}){3}$/i.test(value),
    'Enter an authenticator code or recovery code.'
  )
export const mfaPasswordSchema = z.strictObject({ password: z.string().min(1).max(128) })
export const mfaConfirmSchema = z.strictObject({ code: authenticatorCodeSchema })
export const mfaManageSchema = mfaPasswordSchema.extend({ code: mfaProofSchema })
export const mfaSignInSchema = z.strictObject({
  challengeToken: z.string().regex(/^[A-Za-z0-9_-]{64}$/),
  code: mfaProofSchema
})
export type MfaStatus = {
  enabled: boolean
  hasPassword: boolean
  recoveryCodesRemaining: number
}
export type MfaEnrollment = {
  secret: string
  uri: string
  qrCode: string
  expiresAt: string
}
export type MfaChallenge = {
  mfaRequired: true
  challengeToken: string
  expiresIn: number
}
