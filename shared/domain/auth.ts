import { z } from 'zod'

export const roles = ['admin', 'editor', 'viewer'] as const
export type Role = (typeof roles)[number]
export type AuthUser = {
  id: string
  email: string
  name: string
  role: Role
  enabled: boolean
  realtimeAlertToasts: boolean
  hasPassword: boolean
  mfaEnabled: boolean
  createdAt: string
  lastSignInAt: string | null
}
export type AuthSession = {
  id: string
  createdAt: string
  current: boolean
  userAgent: string
}
export type AuthProvider = string
export type AuthConfiguration = {
  company: string
  setupRequired: boolean
  providers: import('./auth-provider').AuthProviderOption[]
}
export const sessionRevocationSchema = z.object({ id: z.uuid().optional() })

export const passwordSchema = z.string().min(12, 'Use at least 12 characters.').max(128)
export const userInputSchema = z.object({
  email: z.email('Enter a valid email address.').trim().toLowerCase().max(254),
  name: z.string().trim().min(1, 'Enter your name.').max(100),
  role: z.enum(roles),
  enabled: z.boolean().default(true),
  password: passwordSchema.optional()
})
export type UserInput = z.infer<typeof userInputSchema>
export const signInSchema = z.object({
  rememberMe: z.boolean().default(false),
  email: z.email('Enter a valid email address.').trim().toLowerCase().max(254),
  password: z.string().min(1, 'Enter your password.').max(128)
})
export const setupSchema = userInputSchema
  .pick({
    email: true,
    name: true
  })
  .extend({ password: passwordSchema })
export const profileSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name.').max(100),
  currentPassword: z.string().max(128).optional(),
  password: passwordSchema.optional()
})
export const profileFormSchema = profileSchema
  .extend({ repeatPassword: z.string().max(128).optional() })
  .superRefine((input, context) => {
    if (input.password && !input.currentPassword) {
      context.addIssue({
        code: 'custom',
        path: ['currentPassword'],
        message: 'Enter your current password.'
      })
    }

    if (input.password && !input.repeatPassword) {
      context.addIssue({
        code: 'custom',
        path: ['repeatPassword'],
        message: 'Repeat your new password.'
      })
    } else if (input.password !== input.repeatPassword && input.repeatPassword) {
      context.addIssue({
        code: 'custom',
        path: ['repeatPassword'],
        message: 'Passwords do not match.'
      })
    }
  })

export const canEdit = (role?: Role) => role === 'admin' || role === 'editor'

export const notificationPreferencesSchema = z.strictObject({ realtimeAlertToasts: z.boolean() })
export type NotificationPreferences = z.infer<typeof notificationPreferencesSchema>
