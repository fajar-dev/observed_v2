<script setup lang="ts">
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
    value: number(180),
    unit: 'µε',
    color: 'text-cyan-200/80'
  },
  {
    kind: 'acceleration' as const,
    label: t('auth.accelerometer'),
    value: number(0.0033, 4),
    unit: 'g',
    color: 'text-teal-200/80'
  },
  {
    kind: 'temperature' as const,
    label: t('auth.temperature'),
    value: number(28.4, 1),
    unit: '°C',
    color: 'text-amber-200/80'
  },
  {
    kind: 'tilt' as const,
    label: t('auth.tiltMeter'),
    value: number(0.12, 2),
    unit: '°',
    color: 'text-sky-200/80'
  },
  {
    kind: 'distance' as const,
    label: t('auth.laserDistanceMeter'),
    value: number(12.48, 2),
    unit: 'm',
    color: 'text-violet-200/80'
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
    <div class="grid gap-space-sm">
      <div
        v-for="(row, index) in [signals.slice(0, 2), signals.slice(2)]"
        :key="index"
        class="grid gap-space-sm"
        :class="index === 0 ? 'grid-cols-pair' : 'grid-cols-trio'"
      >
        <UCard
          v-for="signal in row"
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
    </div>
    <figcaption class="auth-chart-note">
      {{ t('auth.illustrativeSensorSignals') }}
    </figcaption>
  </figure>
</template>
