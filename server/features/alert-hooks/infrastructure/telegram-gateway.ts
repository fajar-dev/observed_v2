import type { TelegramTransport } from '~~/server/domain/ports'
import { ApplicationError } from '~~/server/domain/application-error'

/** Fixed HTTPS origin and sanitized errors keep bot tokens out of diagnostics. */
export class TelegramGateway implements TelegramTransport {
  constructor(private readonly request: typeof fetch = fetch) {}

  private async call(token: string, method: 'sendMessage' | 'getMe' | 'getChat', body: object) {
    try {
      const response = await this.request(`https://api.telegram.org/bot${token}/${method}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        redirect: 'error',
        signal: AbortSignal.timeout(10000)
      })
      const result = (await response.json()) as { ok?: boolean }

      if (!response.ok || result.ok !== true) {
        throw new Error('Telegram request rejected')
      }
    } catch {
      throw new ApplicationError({
        statusCode: 502,
        statusMessage: 'Telegram request failed. Check the bot token, chat IDs, and bot access.'
      })
    }
  }

  async send(token: string, chatId: string, text: string) {
    await this.call(token, 'sendMessage', {
      chat_id: chatId,
      text: Array.from(text).slice(0, 4096).join(''),
      link_preview_options: { is_disabled: true }
    })
  }

  async verify(token: string, chatIds: string[]) {
    await this.call(token, 'getMe', {})

    for (let offset = 0; offset < chatIds.length; offset += 4) {
      await Promise.all(
        chatIds.slice(offset, offset + 4).map(chat_id => this.call(token, 'getChat', { chat_id }))
      )
    }
  }
}
