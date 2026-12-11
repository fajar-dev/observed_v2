import type { Ref } from 'vue'
import type { QueryResultPage } from '#shared/domain/query'
import type { QueryTableRange } from '../domain/table-window'

/** Retain only the visible server pages and their neighbors; scrolling never reruns InfluxDB. */
export function useStoredQueryWindow(
  snapshot: () => string | undefined,
  range: Ref<QueryTableRange>
) {
  const api = useApiRequest()
  const pages = shallowRef(new Map<number, QueryResultPage>())
  const pending = ref(false)
  const error = ref('')
  let request: AbortController | undefined
  const bounds = computed(() => ({
    first: Math.max(1, Math.floor(range.value.start / 100)),
    last: Math.ceil(range.value.end / 100) + 1
  }))
  watch(
    snapshot,
    () => {
      request?.abort()
      pages.value = new Map()
    },
    { flush: 'sync' }
  )
  watch(
    [snapshot, () => bounds.value.first, () => bounds.value.last],
    async () => {
      request?.abort()
      const id = snapshot()
      error.value = ''
      pending.value = false

      if (!id) {
        return
      }

      const current = new AbortController()
      request = current
      const wanted = Array.from(
        { length: bounds.value.last - bounds.value.first + 1 },
        (_, index) => bounds.value.first + index
      )
      pages.value = new Map([...pages.value].filter(([page]) => wanted.includes(page)))
      const missing = wanted.filter(page => !pages.value.has(page))
      pending.value = !!missing.length

      try {
        await Promise.all(
          missing.map(async (page) => {
            const result = await api<QueryResultPage>('queries/results/' + id, {
              query: {
                page,
                limit: 100
              },
              signal: current.signal
            })

            if (!current.signal.aborted && snapshot() === id) {
              pages.value = new Map(pages.value).set(page, result)
            }
          })
        )
      } catch (failure) {
        if (!current.signal.aborted && snapshot() === id) {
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
  const data = computed(() => {
    const entries = [...pages.value].sort(([left], [right]) => left - right)

    if (!entries.length) {
      return
    }

    const first = entries[0]!
    // Do not join non-contiguous pages while requests arrive in a different order.
    const contiguous = entries.filter(([page], index) => page === first[0] + index)

    return {
      ...first[1],
      rows: contiguous.flatMap(([, result]) => result.rows),
      offset: (first[0] - 1) * 100
    }
  })

  return {
    data,
    pending,
    error
  }
}
