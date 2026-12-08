import { randomUUID } from 'node:crypto'
import type { ActivityInput, ActivityQuery } from '#shared/domain/activity'
import type { ActivityRepository } from '../domain/activity.repository'

export class ActivityService {
  constructor(
    private readonly repository: ActivityRepository,
    private readonly now: () => Date = () => new Date()
  ) {}

  record(input: ActivityInput) {
    return this.repository.append({
      ...input,
      id: randomUUID(),
      occurredAt: this.now().toISOString(),
      outcome: input.outcome ?? (input.status >= 400 ? 'failure' : 'success')
    })
  }

  page(query: ActivityQuery) {
    return this.repository.page(query)
  }
}
