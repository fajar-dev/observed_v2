import type { QueryResult } from '../domain/query-result'

/** Preserve original query identity when a result fails or the result array changes order. */
export function useQueryResultSelection(results: () => QueryResult[]) {
  const { t } = useLocalization()
  const selected = ref(0)
  const choices = computed(() =>
    results().map((result, index) => ({
      label: t('queries.query') + ' ' + String.fromCharCode(65 + (result.queryIndex ?? index)),
      value: result.queryIndex ?? index
    }))
  )
  watch(
    choices,
    (items) => {
      if (!items.some(item => item.value === selected.value)) {
        selected.value = items[0]?.value ?? 0
      }
    },
    {
      immediate: true,
      flush: 'sync'
    }
  )
  const result = computed(() =>
    results().find((item, index) => (item.queryIndex ?? index) === selected.value)
  )

  return {
    selected,
    choices,
    result
  }
}
