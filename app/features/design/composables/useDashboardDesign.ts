import type { ComputedRef, InjectionKey } from 'vue'
import type { DashboardDesign } from '#shared/domain/dashboard-design'
import type { PanelOptions } from '#shared/domain/panel'
import { panelDesignOptions } from '../utils/design-style'

const designKey: InjectionKey<ComputedRef<DashboardDesign | undefined>> = Symbol('dashboard-design')
export function provideDashboardDesign(value: ComputedRef<DashboardDesign | undefined>) {
  provide(designKey, value)
}

export function useDashboardDesign() {
  return inject(
    designKey,
    computed(() => undefined)
  )
}

export function usePanelDesign(options: ComputedRef<PanelOptions>) {
  const design = useDashboardDesign()

  return computed(() => panelDesignOptions(options.value, design.value))
}
