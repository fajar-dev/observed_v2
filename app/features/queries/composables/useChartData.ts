import type { ChartDataInput } from '../application/chart-data'
import { unpackChartData } from '../application/chart-data'
import { chartWorkerPool } from '../infrastructure/chart-worker-pool'
import type { TimeSeries } from '../domain/time-series'

export function useChartData(input: () => ChartDataInput | undefined) {
  const series = shallowRef<TimeSeries[]>([])
  const pending = ref(false)
  const failed = ref(false)
  let version = 0
  let disposed = false
  let lease: ReturnType<typeof chartWorkerPool.acquire> | undefined
  onMounted(() => {
    lease = chartWorkerPool.acquire()
    watch(
      () => {
        const value = input()

        return value
          ? {
              ...value,
              options: JSON.parse(JSON.stringify(value.options))
            }
          : undefined
      },
      (value) => {
        const current = ++version
        failed.value = false
        pending.value = !!value
        lease?.cancel()

        if (!value) {
          series.value = []

          return
        }

        lease?.submit(
          {
            ...value,
            results: toRaw(value.results),
            options: value.options
          },
          (packed) => {
            if (disposed || current !== version) {
              return
            }

            series.value = unpackChartData(packed)
            pending.value = false
          },
          () => {
            if (disposed || current !== version) {
              return
            }

            series.value = []
            pending.value = false
            failed.value = true
          }
        )
      },
      { immediate: true }
    )
  })
  onScopeDispose(() => {
    disposed = true
    lease?.dispose()
  })

  return {
    series,
    pending,
    failed
  }
}
