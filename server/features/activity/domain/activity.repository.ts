import type { ActivityEntry, ActivityQuery } from '#shared/domain/activity'
import type { Page } from '#shared/domain/collection'

export interface ActivityRepository {
  append(entry: ActivityEntry): Promise<void>
  page(query: ActivityQuery): Promise<Page<ActivityEntry>>
}
