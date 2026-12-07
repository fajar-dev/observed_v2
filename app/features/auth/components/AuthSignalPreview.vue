<script setup lang="ts">
import { useAuthSignalAnimation } from '~/features/auth/composables/useAuthSignalAnimation'

const { readings } = useAuthSignalAnimation()
const { t, locale } = useLocalization()
const number = (value: number, digits = 0) =>
  new Intl.NumberFormat(locale.value, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  }).format(value)
const signals = computed(() => [
  {
    kind: 'strain' as const,
    label: t('auth.strainGauge'),
    value: number(readings.value.strain),
    unit: 'µε',
    color: 'text-cyan-200/80'
  },
  {
    kind: 'acceleration' as const,
    label: t('auth.accelerometer'),
    value: number(readings.value.acceleration, 4),
    unit: 'g',
    color: 'text-teal-200/80'
  },
  {
    kind: 'temperature' as const,
    label: t('auth.temperature'),
    value: number(readings.value.temperature, 1),
    unit: '°C',
    color: 'text-amber-200/80'
  }
])
const cardUi = {
  root: 'bg-white/5 ring-none shadow-none rounded-card backdrop-blur-sm dark:bg-white/5',
  body: 'p-space-md sm:p-space-md'
}
</script>

<template>
  <figure
    class="auth-sensor-charts"
    :aria-label="t('auth.illustrativeSensorSignals')"
  >
    <div class="grid grid-cols-trio gap-space-sm">
      <UCard
        v-for="signal in signals"
        :key="signal.kind"
        :ui="cardUi"
      >
        <p class="text-xs text-white/70">
          {{ signal.label }}
        </p>
        <p class="mt-space-xs text-heading font-medium tabular-nums text-white">
          {{ signal.value }}
          <span
            class="text-xs font-normal"
            :class="signal.color"
          >{{ signal.unit }}</span>
        </p>
        <AuthSignalChart
          :kind="signal.kind"
          :class="signal.color"
        />
      </UCard>
    </div>
    <figcaption class="auth-chart-note">
      {{ t('auth.illustrativeSensorSignals') }}
    </figcaption>
  </figure>
</template>
