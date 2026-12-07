import {
  useDocumentVisibility,
  useIntervalFn,
  useMediaQuery,
  usePreferredReducedMotion
} from '@vueuse/core'

export function useAuthSignalAnimation() {
  const phase = ref(0)
  const desktopBanner = useMediaQuery('(width > 64rem) and (height > 36rem)')
  const reducedMotion = usePreferredReducedMotion()
  const visibility = useDocumentVisibility()
  const enabled = computed(
    () => desktopBanner.value && reducedMotion.value !== 'reduce' && visibility.value === 'visible'
  )
  const { pause, resume } = useIntervalFn(
    () => {
      phase.value += 1
    },
    1200,
    { immediate: false }
  )

  watch(
    enabled,
    (active) => {
      if (active) {
        resume()
      } else {
        pause()
        phase.value = 0
      }
    },
    { immediate: true }
  )

  const readings = computed(() => ({
    strain: 180 + Math.round(Math.sin(phase.value * 0.7) * 6),
    acceleration: (3.2 + Math.sin(phase.value * 0.9) * 0.4) / 980.665,
    temperature: 28.4 + Math.sin(phase.value * 0.3) * 0.22
  }))

  return { readings }
}
