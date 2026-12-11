import type { PanelOptions } from '#shared/domain/panel'
import type { QueryResponse } from '#shared/domain/query'
import { toSensorMapSeries, reduceDisplayValue } from '~/features/queries/domain/time-series'
import { seriesMetricOptions } from '~/features/queries/domain/threshold-settings'
import { formatMetric, metricColor } from '~/features/queries/domain/metric-format'

/** Marker overrides are independent of geographic/image coordinates and never rewrite source queries. */
export function sensorMapReadings(settings: PanelOptions, results: QueryResponse[]) {
  const markers = settings.sensorMarkers ?? []
  const series = toSensorMapSeries(
    results,
    settings,
    markers.map(marker => marker.series)
  )

  return markers.map((marker) => {
    const item = series.find(item => item.id === marker.series || item.field === marker.series)
    const appearance = seriesMetricOptions(item, settings, marker.thresholdOverride)
    const value = item ? reduceDisplayValue(item, appearance.reducer) : null

    return {
      ...marker,
      text: item ? formatMetric(value, appearance) : '—',
      color: item ? metricColor(value, appearance) : 'var(--ui-text-muted)'
    }
  })
}
