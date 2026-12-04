import { z } from 'zod'
import { name } from './common'

export const emailAddressSchema = z
  .string()
  .trim()
  .pipe(z.email().max(254))
  .transform(value => value.toLowerCase())
const unique = (values: string[]) => new Set(values).size === values.length
export const emailRecipientsSchema = z
  .array(emailAddressSchema)
  .min(1)
  .max(50)
  .refine(unique, 'Use each email address only once.')
export const telegramChatIdSchema = z
  .string()
  .trim()
  .max(100)
  .regex(
    /^(?:-?[1-9]\d{0,19}|@[A-Za-z][A-Za-z0-9_]{4,31})$/,
    'Enter a numeric chat ID or a public channel username.'
  )
  .transform(value => (value.startsWith('@') ? value.toLowerCase() : value))
export const telegramChatIdsSchema = z
  .array(telegramChatIdSchema)
  .min(1)
  .max(50)
  .refine(unique, 'Use each chat ID only once.')

export const emailHookSchema = z.object({
  type: z.literal('email'),
  name,
  recipients: emailRecipientsSchema,
  host: z
    .string()
    .trim()
    .min(1)
    .max(253)
    .refine(
      value => !/[\s/:?#@]/.test(value) || /^[\da-f:]+$/i.test(value),
      'Enter a hostname or IP address without a URL scheme.'
    ),
  port: z.number().int().min(1).max(65535),
  security: z.enum(['starttls', 'tls', 'none']),
  username: z.string().trim().max(320).default(''),
  password: z.string().min(1).max(2000).optional(),
  fromAddress: emailAddressSchema,
  fromName: z
    .string()
    .trim()
    .max(120)
    .refine(value => !/[\r\n]/.test(value), 'Use a single line.')
    .default('Observed')
})
export const telegramHookSchema = z.object({
  type: z.literal('telegram'),
  name,
  chatIds: telegramChatIdsSchema,
  botToken: z
    .string()
    .trim()
    .regex(/^\d+:[A-Za-z0-9_-]{20,200}$/, 'Enter a valid Telegram bot token.')
    .optional()
})
export const alertHookSchema = z.discriminatedUnion('type', [emailHookSchema, telegramHookSchema])
export type EmailHookInput = z.infer<typeof emailHookSchema>
export type TelegramHookInput = z.infer<typeof telegramHookSchema>
export type AlertHookInput = z.infer<typeof alertHookSchema>
export type AlertHookSettings =
  Omit<EmailHookInput, 'password'> | Omit<TelegramHookInput, 'botToken'>
export type AlertHook = AlertHookSettings & {
  id: string
  hasSecret: boolean
}
export type AlertHookOption = {
  id: string
  name: string
  type: AlertHookInput['type']
  recipientCount: number
}

export const alertDeliverySchema = z.discriminatedUnion('method', [
  z.object({ method: z.literal('in-app') }),
  z.object({
    method: z.literal('email'),
    emailHookId: z.uuid()
  }),
  z.object({
    method: z.literal('telegram'),
    telegramHookId: z.uuid()
  }),
  z.object({
    method: z.literal('both'),
    emailHookId: z.uuid(),
    telegramHookId: z.uuid()
  })
])
export type AlertDelivery = z.infer<typeof alertDeliverySchema>
export function selectedAlertHooks(delivery: AlertDelivery) {
  const hooks: {
    id: string
    type: AlertHookInput['type']
  }[] = []

  if ('emailHookId' in delivery) {
    hooks.push({
      id: delivery.emailHookId,
      type: 'email'
    })
  }

  if ('telegramHookId' in delivery) {
    hooks.push({
      id: delivery.telegramHookId,
      type: 'telegram'
    })
  }

  return hooks
}
