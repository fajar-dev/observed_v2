import type { ActivityEntry, ActivityChange } from '#shared/domain/activity'

export type ActivityMutation = {
  area: ActivityEntry['area']
  resourceId: string
  action: Exclude<ActivityEntry['action'], 'signIn'>
  changes: ActivityChange[]
}

export interface ActivityMutationSink {
  readonly active: boolean
  record(
    area: ActivityEntry['area'],
    resourceId: string,
    before: unknown,
    after: unknown,
    action?: ActivityMutation['action']
  ): void
}

const omitted = new Set([
  'id',
  'createdAt',
  'updatedAt',
  'created_at',
  'last_sign_in_at',
  'lastSignInAt',
  'revision',
  'evaluation',
  'evaluationHistory',
  'pendingSince',
  'notifiedTargets',
  'notificationFiring',
  'next_evaluation_at'
])
const sensitive =
  /password|secret|token|ciphertext|credential|hash|recovery|subject|query$|queries$|url$|image$|content$|headers?/i
const visible = new Set([
  'deletedAt',
  'name',
  'title',
  'description',
  'email',
  'role',
  'enabled',
  'type',
  'kind',
  'allow_signup',
  'folder',
  'queryLanguage',
  'organization',
  'database',
  'username',
  'host',
  'port',
  'secure',
  'fromName',
  'fromEmail',
  'receivers',
  'recipients',
  'security',
  'fromAddress',
  'chatIds',
  'interval',
  'pendingFor',
  'muteUntil',
  'condition',
  'operator',
  'threshold',
  'reducer',
  'noDataTimeout',
  'noDataFor',
  'timestampField',
  'summary',
  'severity',
  'field',
  'dataSourceId',
  'method',
  'emailHookId',
  'telegramHookId',
  'delivery',
  'realtime_alert_toasts',
  'realtimeAlertToasts',
  'mfa_enabled',
  'mfaEnabled',
  'provider',
  'revoked',
  'unit',
  'decimals',
  'color',
  'background',
  'refresh',
  'range',
  'x',
  'y',
  'w',
  'h'
])

/** Only bounded allowlisted scalar values leave this function; private payloads stay opaque. */
export function activityChanges(before: unknown, after: unknown): ActivityChange[] {
  const changes: ActivityChange[] = []
  const equal = (left: unknown, right: unknown) => JSON.stringify(left) === JSON.stringify(right)
  const object = (value: unknown): value is Record<string, unknown> =>
    !!value && typeof value === 'object' && !Array.isArray(value)
  const scalar = (value: unknown) =>
    value === undefined || value === null
      ? null
      : typeof value === 'boolean' || typeof value === 'number'
        ? value
        : typeof value === 'string'
          ? value.slice(0, 500)
          : null

  function visit(left: unknown, right: unknown, path: string, key: string, depth: number) {
    if (omitted.has(key) || equal(left, right)) {
      return
    }

    if (sensitive.test(key) || depth >= 8) {
      changes.push({
        field: path,
        before: null,
        after: null,
        redacted: true
      })

      return
    }

    if (object(left) || object(right)) {
      const previous = object(left) ? left : {}
      const current = object(right) ? right : {}

      for (const child of new Set([...Object.keys(previous), ...Object.keys(current)])) {
        visit(previous[child], current[child], path ? path + '.' + child : child, child, depth + 1)
      }

      return
    }

    if (Array.isArray(left) || Array.isArray(right)) {
      const previous = Array.isArray(left) ? left : []
      const current = Array.isArray(right) ? right : []

      if (visible.has(key) && [...previous, ...current].every(value => typeof value === 'string')) {
        changes.push({
          field: path,
          before: previous.join(', ').slice(0, 500),
          after: current.join(', ').slice(0, 500),
          redacted: false
        })
      } else {
        const identified = [...previous, ...current].every(
          value => object(value) && typeof value.id === 'string'
        )

        if (identified) {
          const oldItems = new Map(previous.map(value => [value.id, value]))
          const newItems = new Map(current.map(value => [value.id, value]))

          for (const id of new Set([...oldItems.keys(), ...newItems.keys()])) {
            visit(oldItems.get(id), newItems.get(id), path + '[' + id + ']', key, depth + 1)
          }

          if (
            !equal(
              previous.map(value => value.id),
              current.map(value => value.id)
            )
          ) {
            changes.push({
              field: path + '.order',
              before: null,
              after: null,
              redacted: true
            })
          }
        } else {
          changes.push({
            field: path,
            before: null,
            after: null,
            redacted: true
          })
        }
      }

      return
    }

    changes.push({
      field: path,
      before: visible.has(key) ? scalar(left) : null,
      after: visible.has(key) ? scalar(right) : null,
      redacted: !visible.has(key)
    })
  }

  visit(before, after, '', '', 0)

  return changes
}
