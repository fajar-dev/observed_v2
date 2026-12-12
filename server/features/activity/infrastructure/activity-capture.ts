import { AsyncLocalStorage } from 'node:async_hooks'
import { activityChanges } from '../domain/activity-mutations'
import type { ActivityMutation, ActivityMutationSink } from '../domain/activity-mutations'
import type { ActivityEntry } from '#shared/domain/activity'

/** Request-local mutation collection; background evaluations never acquire a user scope. */
export class ActivityCapture implements ActivityMutationSink {
  private readonly scope = new AsyncLocalStorage<ActivityMutation[]>()

  run<T>(mutations: ActivityMutation[], action: () => Promise<T>) {
    return this.scope.run(mutations, action)
  }

  get active() {
    return !!this.scope.getStore()
  }

  record(
    area: ActivityEntry['area'],
    resourceId: string,
    before: unknown,
    after: unknown,
    action?: ActivityMutation['action']
  ) {
    const entries = this.scope.getStore()

    if (!entries) {
      return
    }

    const changes = activityChanges(before, after)

    if (changes.length) {
      entries.push({
        area,
        resourceId,
        action: action ?? (before == null ? 'create' : after == null ? 'delete' : 'update'),
        changes
      })
    }
  }
}
