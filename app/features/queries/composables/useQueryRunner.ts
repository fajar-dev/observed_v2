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

  async function run(inputs: QueryRequest[]) {
    if (signingOut.value) {
      cancel()

      return
    }

    loading.value = inputs.length > 0
    const batch = await runner.run(inputs)

    if (!batch) {
      return
    }

    results.value = batch.results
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
