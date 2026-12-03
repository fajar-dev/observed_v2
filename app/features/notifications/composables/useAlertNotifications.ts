import type {
  AlertNotification,
  NotificationPage,
  NotificationSnapshot
} from '#shared/domain/notification'

export function useAlertNotifications() {
  const snapshot = useState<NotificationSnapshot>('alert-notifications', () => ({
    items: [],
    cursor: '0'
  }))
  const dismissedCursor = useState<string | null>(
    'alert-notifications-dismissed-cursor',
    () => null
  )
  const hasIndicator = computed(
    () =>
      snapshot.value.items.length > 0
      && (dismissedCursor.value === null
        || BigInt(snapshot.value.cursor) > BigInt(dismissedCursor.value))
  )

  function dismissIndicator() {
    dismissedCursor.value = snapshot.value.cursor
  }

  const loading = useState('alert-notifications-loading', () => true)
  const api = useApiRequest()
  const { user } = useAuthentication()
  const history = ref<AlertNotification[]>([])
  const nextBefore = ref<string | null>(null)
  const historyLoaded = ref(false)
  const loadingMore = ref(false)
  const historyError = ref('')
  let generation = 0
  const items = computed(() => {
    const merged = new Map(history.value.map(item => [item.id, item]))

    const recent = historyLoaded.value ? snapshot.value.items : snapshot.value.items.slice(0, 25)

    for (const item of recent) {
      if (
        !historyLoaded.value
        || merged.has(item.id)
        || BigInt(item.sequence) > BigInt(history.value[0]?.sequence ?? '0')
      ) {
        merged.set(item.id, item)
      }
    }

    return [...merged.values()].sort((a, b) => (BigInt(a.sequence) > BigInt(b.sequence) ? -1 : 1))
  })

  function reset() {
    generation++
    history.value = []
    historyLoaded.value = false
    nextBefore.value = null
    historyError.value = ''
    loadingMore.value = false
  }

  async function loadMore(initial = !historyLoaded.value) {
    if (loadingMore.value || (!initial && !nextBefore.value)) {
      return
    }

    const requestGeneration = generation
    loadingMore.value = true
    historyError.value = ''

    try {
      const page = await api<NotificationPage>(
        'notifications?history=true'
        + (!initial && nextBefore.value ? '&before=' + nextBefore.value : '')
      )

      if (requestGeneration !== generation) {
        return
      }

      history.value = initial ? page.items : [...history.value, ...page.items]
      historyLoaded.value = true
      nextBefore.value = page.nextBefore
    } catch (error) {
      if (requestGeneration === generation) {
        historyError.value = apiErrorMessage(error)
      }
    } finally {
      if (requestGeneration === generation) {
        loadingMore.value = false
      }
    }
  }

  async function startHistory() {
    reset()
    await loadMore(true)
  }

  watch(() => user.value?.id, reset)
  onScopeDispose(reset)

  return {
    snapshot,
    hasIndicator,
    dismissIndicator,
    items,
    loading,
    startHistory,
    loadMore,
    loadingMore,
    historyError,
    nextBefore
  }
}
