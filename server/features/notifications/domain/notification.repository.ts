import type {
  AlertNotification,
  NotificationSnapshot,
  NotificationPage
} from '#shared/domain/notification'

export interface NotificationRepository {
  page(before?: string): Promise<NotificationPage>
  snapshot(): Promise<NotificationSnapshot>
  after(cursor: string, through: string): Promise<AlertNotification[]>
}
