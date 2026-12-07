<script setup lang="ts">
defineProps<{ kind: 'strain' | 'acceleration' | 'temperature' }>()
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
    <g data-motion="strain">
      <g
        v-for="offset in [0, 480]"
        :key="offset"
        :transform="`translate(${offset} 0)`"
      >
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
      </g>
    </g>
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
    <g data-motion="acceleration">
      <path
        v-for="offset in [0, 240]"
        :key="offset"
        :transform="`translate(${offset} 0)`"
        d="M0 36 L10 35 16 42 22 24 28 47 34 31 40 36 50 36 56 20 62 56 68 8 74 62 80 18 86 44 92 32 104 36 114 35 120 42 126 22 132 51 138 15 144 56 150 26 156 40 162 34 174 36 184 35 190 25 196 48 202 18 208 53 214 28 220 40 230 35 240 36"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linejoin="round"
        stroke-linecap="round"
      />
    </g>
  </svg>
  <svg
    v-else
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
      data-motion="temperature"
      :style="{ animationDelay: `${index * -0.3}s` }"
    />
  </svg>
</template>
