import type { MaybeRefOrGetter, WatchSource } from 'vue'

/** Paginate the permission-filtered, searched and sorted collection. */
export function useListPagination<T>(source: MaybeRefOrGetter<T[]>, resetOn: WatchSource[] = []) {
  const page = ref(1)
  const limit = ref(25)
  const total = computed(() => toValue(source).length)
  const pages = computed(() => Math.max(1, Math.ceil(total.value / limit.value)))
  const items = computed(() =>
    toValue(source).slice((page.value - 1) * limit.value, page.value * limit.value)
  )

  watch(resetOn, () => {
    page.value = 1
  })
  watch(limit, () => {
    page.value = 1
  })
  watch(pages, (value) => {
    page.value = Math.min(page.value, value)
  })

  return {
    page,
    limit,
    total,
    items
  }
}
