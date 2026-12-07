<script setup lang="ts">
defineProps<{ kind: 'strain' | 'acceleration' | 'temperature' | 'tilt' | 'distance' }>()
const gradientId = useId()
const bars = [12, 21, 17, 28, 24, 34, 30, 38]
</script>

<template>
  <svg
    v-if="kind === 'strain'"
    viewBox="0 -8 480 108"
    preserveAspectRatio="none"
    fill="none"
    aria-hidden="true"
    class="auth-signal-plot"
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
          stop-opacity="0.16"
        />
        <stop
          offset="100%"
          stop-color="currentColor"
          stop-opacity="0"
        />
      </linearGradient>
    </defs>
    <path
      d="M0 48H480"
      stroke="currentColor"
      stroke-opacity="0.06"
    />
    <path
      d="M0 60 C30 60 40 40 70 44 S110 70 140 36 S180 26 210 40 S250 20 280 30 S330 58 360 28 S410 36 440 44 S466 60 480 60 L480 96H0Z"
      :fill="'url(#' + gradientId + ')'"
    />
    <path
      d="M0 60 C30 60 40 40 70 44 S110 70 140 36 S180 26 210 40 S250 20 280 30 S330 58 360 28 S410 36 440 44 S466 60 480 60"
      stroke="currentColor"
      stroke-width="1.5"
      vector-effect="non-scaling-stroke"
      stroke-linecap="round"
    />
  </svg>
  <svg
    v-else-if="kind === 'acceleration'"
    viewBox="0 0 240 72"
    fill="none"
    aria-hidden="true"
    class="auth-signal-plot"
  >
    <path
      d="M0 36H240"
      stroke="currentColor"
      stroke-opacity="0.12"
      stroke-dasharray="3 5"
    />
    <path
      d="M0 36 L10 35 16 42 22 24 28 47 34 31 40 36 50 36 56 20 62 56 68 8 74 62 80 18 86 44 92 32 104 36 114 35 120 42 126 22 132 51 138 15 144 56 150 26 156 40 162 34 174 36 184 35 190 25 196 48 202 18 208 53 214 28 220 40 230 35 240 36"
      stroke="currentColor"
      stroke-width="1.5"
      stroke-linejoin="round"
      stroke-linecap="round"
    />
  </svg>
  <svg
    v-else-if="kind === 'temperature'"
    viewBox="0 0 160 48"
    fill="none"
    aria-hidden="true"
    class="auth-signal-plot"
  >
    <path
      d="M0 44H160"
      stroke="currentColor"
      stroke-opacity="0.12"
    />
    <rect
      v-for="(height, index) in bars"
      :key="index"
      :x="index * 20 + 4"
      :y="44 - height"
      width="12"
      :height="height"
      rx="3"
      fill="currentColor"
      :fill-opacity="0.35 + index * 0.07"
    />
  </svg>
  <svg
    v-else-if="kind === 'tilt'"
    viewBox="0 0 160 72"
    fill="none"
    aria-hidden="true"
    class="auth-signal-plot"
  >
    <path
      d="M28 64a52 52 0 0 1 104 0"
      stroke="currentColor"
      stroke-opacity="0.16"
      stroke-width="7"
      stroke-linecap="round"
    />
    <path
      d="M28 64a52 52 0 0 1 57-52"
      stroke="currentColor"
      stroke-width="7"
      stroke-linecap="round"
    />
    <path
      d="M80 64l8-43"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
    />
    <circle
      cx="80"
      cy="64"
      r="4"
      fill="currentColor"
    />
  </svg>
  <svg
    v-else
    viewBox="0 0 160 72"
    fill="none"
    aria-hidden="true"
    class="auth-signal-plot"
  >
    <path
      d="M16 16v40M144 16v40"
      stroke="currentColor"
      stroke-opacity="0.3"
      stroke-width="3"
    />
    <path
      d="M23 36h114"
      stroke="currentColor"
      stroke-dasharray="3 4"
    />
    <path
      d="M34 26L22 36l12 10M126 26l12 10-12 10"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
    <path
      d="M54 57h52M54 54v6M106 54v6"
      stroke="currentColor"
      stroke-opacity="0.25"
    />
  </svg>
</template>
