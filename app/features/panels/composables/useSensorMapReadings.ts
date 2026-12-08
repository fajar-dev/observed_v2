import type { MaybeRefOrGetter } from 'vue'
import type { PanelOptions } from '#shared/domain/panel'
import type { QueryResponse } from '#shared/domain/query'
import { toSensorMapSeries, reduceDisplayValue } from '~/features/queries/domain/time-series'
import { fieldMetricOptions } from '~/features/queries/domain/field-appearance'
import { formatMetric, metricColor } from '~/features/queries/domain/metric-format'

/** Both geographic and image coordinates share bindings, calculations and threshold formatting. */
export function useSensorMapReadings(
  options: MaybeRefOrGetter<PanelOptions>,
  results: MaybeRefOrGetter<QueryResponse[]>
) {
  return computed(() => {
    const settings = toValue(options)
    const markers = settings.sensorMarkers ?? []
    const series = toSensorMapSeries(
      toValue(results),
      settings,
      markers.map(marker => marker.series)
    )

    return markers.map((marker) => {
      const item = series.find(item => item.id === marker.series || item.field === marker.series)
      const appearance = fieldMetricOptions(item?.field, settings)
      const value = item ? reduceDisplayValue(item, settings.reducer) : null

      return {
        ...marker,
        text: item ? formatMetric(value, appearance) : '—',
        color: item ? metricColor(value, appearance) : 'var(--ui-text-muted)'
      }
    })
  })
}
