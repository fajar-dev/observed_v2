import { z } from 'zod'
import { name } from './common'

export const emailAddressSchema = z
  .string()
  .trim()
  .pipe(z.email().max(254))
  .transform(value => value.toLowerCase())
export const smtpAccountSchema = z.object({
  name,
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
export type SmtpAccountInput = z.infer<typeof smtpAccountSchema>
export type SmtpAccount = Omit<SmtpAccountInput, 'password'> & {
  id: string
  hasPassword: boolean
}
export type SmtpAccountOption = {
  id: string
  name: string
}
