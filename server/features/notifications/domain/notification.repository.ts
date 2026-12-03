import type {
  AlertNotification,
  NotificationSnapshot,
  NotificationPage
} from '#shared/domain/notification'

export interface NotificationRepository {
  page(userId: string, before?: string): Promise<NotificationPage>
  snapshot(userId: string): Promise<NotificationSnapshot>
  after(userId: string, cursor: string, through: string): Promise<AlertNotification[]>
  markRead(userId: string, target: { id: string } | { through: string }): Promise<void>
}
