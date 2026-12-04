<script setup lang="ts">
const { t, locale } = useLocalization()
const number = (value: number, digits = 0) =>
  new Intl.NumberFormat(locale.value, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  }).format(value)
const cardUi = {
  root: 'bg-white/10 ring ring-inset ring-white/15 shadow-none rounded-card backdrop-blur-md',
  body: 'p-space-lg sm:p-space-lg'
}
const gradientId = useId()
</script>

<template>
  <figure
    class="auth-sensor-charts"
    :aria-label="t('auth.illustrativeSensorSignals')"
  >
    <div class="grid gap-space-md">
      <div class="grid grid-cols-pair gap-space-md">
        <UCard :ui="cardUi">
          <p class="min-h-control-sm text-xs text-white/80">
            {{ t('auth.strainGauge') }}
          </p>
          <p class="mt-space-sm text-xl font-medium tabular-nums text-white">
            {{ number(180) }} <span class="text-xs font-normal text-white/65">µε</span>
          </p>
          <svg
            viewBox="0 0 240 72"
            fill="none"
            aria-hidden="true"
            class="auth-signal-plot text-blue-200"
          >
            <defs>
              <linearGradient
                :id="gradientId"
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop
                  offset="0%"
                  stop-color="currentColor"
                  stop-opacity="0.25"
                />
                <stop
                  offset="100%"
                  stop-color="currentColor"
                  stop-opacity="0"
                />
              </linearGradient>
            </defs>
            <path
              d="M0 24H240 M0 48H240"
              stroke="white"
              stroke-opacity="0.06"
            />
            <path
              d="M0 58 C16 58 22 40 38 46 S62 60 80 35 S108 26 124 34 S148 16 164 24 S192 38 208 20 S228 18 240 10 L240 72H0Z"
              :fill="'url(#' + gradientId + ')'"
            />
            <path
              d="M0 58 C16 58 22 40 38 46 S62 60 80 35 S108 26 124 34 S148 16 164 24 S192 38 208 20 S228 18 240 10"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
            />
          </svg>
        </UCard>
        <UCard :ui="cardUi">
          <p class="min-h-control-sm text-xs text-white/80">
            {{ t('auth.accelerometer') }}
          </p>
          <p class="mt-space-sm text-xl font-medium tabular-nums text-white">
            {{ number(0.032, 3) }} <span class="text-xs font-normal text-white/65">m/s²</span>
          </p>
          <svg
            viewBox="0 0 240 72"
            fill="none"
            aria-hidden="true"
            class="auth-signal-plot text-green-200"
          >
            <path
              d="M0 36H240"
              stroke="white"
              stroke-opacity="0.12"
              stroke-dasharray="3 5"
            />
            <path
              d="M0 36 L10 35 16 42 22 24 28 47 34 31 40 36 50 36 56 20 62 56 68 8 74 62 80 18 86 44 92 32 104 36 114 35 120 42 126 22 132 51 138 15 144 56 150 26 156 40 162 34 174 36 184 35 190 25 196 48 202 18 208 53 214 28 220 40 230 35 240 36"
              stroke="currentColor"
              stroke-width="1.75"
              stroke-linejoin="round"
              stroke-linecap="round"
            />
          </svg>
        </UCard>
      </div>
      <div class="grid grid-cols-trio gap-space-md">
        <UCard :ui="cardUi">
          <p class="min-h-control-sm text-xs text-white/80">
            {{ t('auth.temperature') }}
          </p>
          <p class="mt-space-sm text-xl font-medium tabular-nums text-white">
            {{ number(28.4, 1) }} <span class="text-xs font-normal text-white/65">°C</span>
          </p>
          <svg
            viewBox="0 0 120 48"
            fill="none"
            aria-hidden="true"
            class="auth-signal-indicator text-yellow-200"
          >
            <path
              d="M16 29V10a6 6 0 0 1 12 0v19a10 10 0 1 1-12 0Z"
              stroke="currentColor"
              stroke-opacity="0.4"
              stroke-width="2"
            />
            <path
              d="M22 18V36"
              stroke="currentColor"
              stroke-width="4"
              stroke-linecap="round"
            />
            <circle
              cx="22"
              cy="36"
              r="5"
              fill="currentColor"
            />
            <path
              d="M42 12H110 M42 24H110 M42 36H110"
              stroke="white"
              stroke-opacity="0.08"
            />
            <path
              d="M44 31C52 31 54 23 62 26S74 29 82 21S96 23 108 16"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
            />
          </svg>
        </UCard>
        <UCard :ui="cardUi">
          <p class="min-h-control-sm text-xs text-white/80">
            {{ t('auth.tiltMeter') }}
          </p>
          <p class="mt-space-sm text-xl font-medium tabular-nums text-white">
            {{ number(0.12, 2) }} <span class="text-xs font-normal text-white/65">°</span>
          </p>
          <svg
            viewBox="0 0 120 48"
            fill="none"
            aria-hidden="true"
            class="auth-signal-indicator text-blue-100"
          >
            <path
              d="M20 42A40 40 0 0 1 100 42"
              stroke="white"
              stroke-opacity="0.12"
              stroke-width="5"
              stroke-linecap="round"
            />
            <path
              d="M20 42A40 40 0 0 1 63 2"
              stroke="currentColor"
              stroke-width="5"
              stroke-linecap="round"
            />
            <path
              d="M60 42L64 12"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
            />
            <circle
              cx="60"
              cy="42"
              r="3"
              fill="currentColor"
            />
          </svg>
        </UCard>
        <UCard :ui="cardUi">
          <p class="min-h-control-sm text-xs text-white/80">
            {{ t('auth.laserDistanceMeter') }}
          </p>
          <p class="mt-space-sm text-xl font-medium tabular-nums text-white">
            {{ number(12.48, 2) }} <span class="text-xs font-normal text-white/65">m</span>
          </p>
          <svg
            viewBox="0 0 120 48"
            fill="none"
            aria-hidden="true"
            class="auth-signal-indicator text-blue-200"
          >
            <path
              d="M12 8V40 M108 8V40"
              stroke="white"
              stroke-opacity="0.25"
              stroke-width="2"
            />
            <path
              d="M16 24H104"
              stroke="currentColor"
              stroke-dasharray="3 4"
            />
            <path
              d="M24 18L16 24 24 30 M96 18L104 24 96 30"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </UCard>
      </div>
    </div>
    <figcaption class="auth-chart-note">
      {{ t('auth.illustrativeSensorSignals') }}
    </figcaption>
  </figure>
</template>
