import nodemailer from 'nodemailer'
import type { EmailHookInput } from '#shared/domain/alert-hook'
import type { AlertMessage, EmailTransport } from '~~/server/domain/ports'
import { ApplicationError } from '~~/server/domain/application-error'

export class SmtpGateway implements EmailTransport {
  constructor(
    private readonly createTransport: typeof nodemailer.createTransport = nodemailer.createTransport
  ) {}

  private transport(account: EmailHookInput) {
    return this.createTransport({
      host: account.host,
      port: account.port,
      secure: account.security === 'tls',
      requireTLS: account.security === 'starttls',
      ignoreTLS: account.security === 'none',
      ...(account.username
        ? {
            auth: {
              user: account.username,
              pass: account.password
            }
          }
        : {}),
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
      dnsTimeout: 10000,
      disableFileAccess: true,
      disableUrlAccess: true,
      logger: false,
      debug: false
    })
  }

  async verify(account: EmailHookInput) {
    const transport = this.transport(account)

    try {
      await transport.verify()
    } catch {
      throw new ApplicationError({
        statusCode: 502,
        statusMessage:
          'SMTP connection failed. Check the server, port, encryption, and credentials.'
      })
    } finally {
      transport.close()
    }
  }

  async send(account: EmailHookInput, recipient: string, message: AlertMessage) {
    const transport = this.transport(account)

    try {
      const result = await transport.sendMail({
        from: {
          name: account.fromName,
          address: account.fromAddress
        },
        to: recipient,
        subject: message.subject,
        text: message.text,
        html: message.html
      })

      if (!result.accepted?.length || result.rejected?.length) {
        throw new Error('Recipient rejected')
      }
    } catch {
      throw new ApplicationError({
        statusCode: 502,
        statusMessage: 'Email delivery failed. Check SMTP settings and recipient addresses.'
      })
    } finally {
      transport.close()
    }
  }
}
