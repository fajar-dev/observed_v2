import type { InjectionKey, Ref } from 'vue'
import type { Panel } from '#shared/domain/panel'

interface SensorMapPlacement {
  active: Ref<string | null>
  select: (id: string | null) => void
  place: (x: number, y: number) => void
}
const key: InjectionKey<SensorMapPlacement> = Symbol('sensor-map-placement')
export function provideSensorMapPlacement(panel: Ref<Panel>) {
  const active = ref<string | null>(null)
  const placement: SensorMapPlacement = {
    active,
    select: (id) => {
      active.value = id
    },
    place: (x, y) => {
      const marker = panel.value.options?.sensorMarkers?.find(item => item.id === active.value)

      if (marker) {
        marker.x = Math.max(0, Math.min(100, x))
        marker.y = Math.max(0, Math.min(100, y))
      }

      active.value = null
    }
  }
  provide(key, placement)

  return placement
}

export function useSensorMapPlacement() {
  return inject(key, undefined)
}
