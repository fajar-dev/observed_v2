import type { NotificationUpdate } from '#shared/domain/notification'
import type { NotificationRepository } from '../domain/notification.repository'

export class NotificationService {
  constructor(private readonly repository: NotificationRepository) {}

  page(before?: string) {
    return this.repository.page(before)
  }

  snapshot() {
    return this.repository.snapshot()
  }

  async update(after?: string): Promise<NotificationUpdate> {
    const snapshot = await this.repository.snapshot()
    // A first connection initializes the inbox without replaying historical toasts.
    const events = after === undefined ? [] : await this.repository.after(after, snapshot.cursor)

    return {
      ...snapshot,
      cursor: events.length === 100 ? events.at(-1)!.sequence : snapshot.cursor,
      events
    }
  }
}
