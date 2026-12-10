import type { QueryRequest } from '#shared/domain/query'
import type { QueryResult } from '../domain/query-result'
import { QueryRunner } from '../application/query-runner'

export function useQueryRunner() {
  const { signingOut } = useAuthentication()
  const runner = new QueryRunner(useQueryExecution(), apiErrorMessage)
  const results = shallowRef<QueryResult[]>([])
  const failures = ref<string[]>([])
  const loading = ref(false)

  function cancel() {
    runner.cancel()
    loading.value = false
  }

  async function run(
    inputs: QueryRequest[],
    options: {
      retainResults?: boolean
      rolling?: boolean
    } = {}
  ) {
    if (signingOut.value) {
      cancel()

      return
    }

    loading.value = inputs.length > 0

    if (!options.retainResults) {
      results.value = []
    }

    const retained = options.retainResults
      ? results.value.filter(result => result.overview?.complete !== false)
      : []
    failures.value = []
    const batch = await runner.run(
      inputs,
      (value) => {
        if (retained.some(result => result.queryIndex === value.queryIndex)) {
          return
        }

        results.value = [
          ...results.value.filter(item => item.queryIndex !== value.queryIndex),
          value
        ].sort((a, b) => (a.queryIndex ?? 0) - (b.queryIndex ?? 0))
      },
      options.rolling ? retained : undefined
    )

    if (!batch) {
      return
    }

    results.value = [
      ...batch.results,
      ...retained.filter(
        result => !batch.results.some(value => value.queryIndex === result.queryIndex)
      )
    ].sort((a, b) => (a.queryIndex ?? 0) - (b.queryIndex ?? 0))
    failures.value = batch.failures
    loading.value = false
  }

  onScopeDispose(cancel)
  watch(
    signingOut,
    (value) => {
      if (value) {
        cancel()
      }
    },
    { flush: 'sync' }
  )

  return {
    results,
    failures,
    loading,
    run,
    cancel
  }
}
