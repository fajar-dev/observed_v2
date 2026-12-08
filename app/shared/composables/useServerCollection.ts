import { refDebounced } from '@vueuse/core'
import type { MaybeRefOrGetter } from 'vue'
import { defaultCollectionLimit } from '#shared/domain/collection'
import type { Page } from '#shared/domain/collection'

/** Request only the visible page; cancelling an old request prevents stale search results. */
export function useServerCollection<T>(
  path: MaybeRefOrGetter<string>,
  filters: MaybeRefOrGetter<Record<string, string | undefined>> = {},
  options: {
    limit?: number
    immediate?: boolean
  } = {}
) {
  const api = useApiRequest()
  const page = ref(1)
  const limit = ref(options.limit ?? defaultCollectionLimit)
  const search = ref('')
  const q = refDebounced(search, 250)
  const sort = ref('updated')
  const order = ref('desc')
  const criteria = computed(() => ({
    q: q.value,
    sort: sort.value,
    order: order.value,
    ...toValue(filters)
  }))
  watch(
    [criteria, limit],
    () => {
      page.value = 1
    },
    { flush: 'sync' }
  )
  const query = computed(() => ({
    ...criteria.value,
    page: page.value,
    limit: limit.value
  }))
  const key = computed(() => 'observe:page:' + toValue(path) + ':' + JSON.stringify(query.value))
  const state = useAsyncData<Page<T>>(
    key,
    (_app, { signal }) =>
      api<Page<T>>(toValue(path), {
        query: query.value,
        signal
      }),
    {
      server: false,
      immediate: options.immediate ?? true,
      default: () => ({
        items: [],
        pagination: {
          page: 1,
          limit: limit.value,
          total: 0,
          totalPages: 0
        }
      })
    }
  )
  const app = useNuxtApp()
  const stopRefresh = app.hook('app:data:refresh', async (keys) => {
    if (keys?.includes('observe:collection:' + toValue(path))) {
      await state.refresh()
    }
  })
  onScopeDispose(stopRefresh)
  const items = computed(() => state.data.value.items)
  const total = computed(() => state.data.value.pagination.total)
  watch(
    () => state.data.value.pagination,
    (pagination) => {
      if (state.status.value === 'success' && page.value > Math.max(1, pagination.totalPages)) {
        page.value = Math.max(1, pagination.totalPages)
      }
    }
  )

  return {
    ...state,
    data: items,
    page,
    limit,
    total,
    search,
    sort,
    order
  }
}
