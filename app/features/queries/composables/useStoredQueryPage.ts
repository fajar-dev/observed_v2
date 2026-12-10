import type { Ref } from 'vue'
import type { QueryResultPage } from '#shared/domain/query'

/** Share lazy paging, cancellation and stale-response protection across table and inspector views. */
export function useStoredQueryPage(
  snapshot: () => string | undefined,
  page: Ref<number>,
  enabled: () => boolean = () => true
) {
  const api = useApiRequest()
  const data = shallowRef<QueryResultPage>()
  const pending = ref(false)
  const error = ref('')
  let request: AbortController | undefined
  watch(
    snapshot,
    () => {
      page.value = 1
    },
    { flush: 'sync' }
  )
  watch(
    [enabled, snapshot, page],
    async () => {
      request?.abort()
      data.value = undefined
      error.value = ''
      pending.value = false
      const id = snapshot()

      if (!enabled() || !id) {
        return
      }

      const current = new AbortController()
      request = current
      pending.value = true

      try {
        const result = await api<QueryResultPage>('queries/results/' + id, {
          query: {
            page: page.value,
            limit: 100
          },
          signal: current.signal
        })

        if (!current.signal.aborted) {
          data.value = result
        }
      } catch (failure) {
        if (!current.signal.aborted) {
          error.value = apiErrorMessage(failure)
        }
      } finally {
        if (request === current) {
          pending.value = false
        }
      }
    },
    { immediate: true }
  )
  onScopeDispose(() => request?.abort())

  return {
    data,
    pending,
    error
  }
}
