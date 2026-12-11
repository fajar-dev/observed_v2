import type { MaybeRefOrGetter } from 'vue'
import type { PanelOptions } from '#shared/domain/panel'
import type { QueryResponse } from '#shared/domain/query'
import { sensorMapReadings } from '../domain/sensor-map-readings'

/** Image plans and geographic maps share the same threshold inheritance and calculations. */
export function useSensorMapReadings(
  options: MaybeRefOrGetter<PanelOptions>,
  results: MaybeRefOrGetter<QueryResponse[]>
) {
  return computed(() => sensorMapReadings(toValue(options), toValue(results)))
}
