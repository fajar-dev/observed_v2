<script setup lang="ts">
import type { PanelOptions } from '#shared/domain/panel'

const props = defineProps<{
  label: string
  value: string
  color: string
  fillColor: string
  percent: number
  options: PanelOptions
}>()
const full = computed(() => ['ring', 'segmented'].includes(props.options.gaugeStyle ?? 'arc'))
const thickness = computed(() =>
  props.options.gaugeThickness === 'thin' ? 7 : props.options.gaugeThickness === 'bold' ? 22 : 14
)

function segment(index: number) {
  const start = ((-90 + index * 15) * Math.PI) / 180
  const end = start + (12 * Math.PI) / 180

  return `M ${100 + 76 * Math.cos(start)} ${100 + 76 * Math.sin(start)} A 76 76 0 0 1 ${100 + 76 * Math.cos(end)} ${100 + 76 * Math.sin(end)}`
}

const needle = computed(() => {
  const angle = Math.PI + (props.percent * Math.PI) / 100

  return {
    x: 100 + 58 * Math.cos(angle),
    y: 100 + 58 * Math.sin(angle)
  }
})
</script>

<template>
  <div class="w-full min-w-none max-w-field text-center">
    <svg
      :viewBox="full ? '0 0 200 215' : '0 0 200 130'"
      class="max-h-gauge w-full"
      role="img"
      :aria-label="label + ': ' + value"
    >
      <template v-if="options.gaugeStyle === 'segmented'">
        <path
          v-for="index in 24"
          :key="index"
          :d="segment(index-1)"
          fill="none"
          :stroke="index <= Math.ceil(percent*24/100) ? fillColor : 'var(--ui-bg-elevated)'"
          :stroke-width="thickness"
        />
      </template>
      <template v-else-if="full">
        <circle
          cx="100"
          cy="100"
          r="76"
          fill="none"
          stroke="var(--ui-bg-elevated)"
          :stroke-width="thickness"
        />
        <circle
          cx="100"
          cy="100"
          r="76"
          fill="none"
          :stroke="fillColor"
          :stroke-width="thickness"
          pathLength="100"
          :stroke-dasharray="percent + ' 100'"
          stroke-linecap="round"
          transform="rotate(-90 100 100)"
        />
      </template>
      <template v-else>
        <path
          d="M20 100 A80 80 0 0 1 180 100"
          fill="none"
          stroke="var(--ui-bg-elevated)"
          :stroke-width="thickness"
        />
        <path
          d="M20 100 A80 80 0 0 1 180 100"
          fill="none"
          :stroke="fillColor"
          :stroke-width="thickness"
          pathLength="100"
          :stroke-dasharray="percent + ' 100'"
          stroke-linecap="round"
        />
        <template v-if="options.gaugeStyle === 'dial'">
          <line
            x1="100"
            y1="100"
            :x2="needle.x"
            :y2="needle.y"
            :stroke="fillColor"
            stroke-width="3"
            stroke-linecap="round"
          />
          <circle
            cx="100"
            cy="100"
            r="5"
            :fill="fillColor"
          />
        </template>
      </template>
      <text
        v-if="value.length <= 18"
        x="100"
        :y="full ? 110 : options.gaugeStyle === 'dial' ? 126 : 105"
        text-anchor="middle"
        :fill="color"
        font-weight="600"
        :font-size="Math.min(25, 230/Math.max(1, value.length))"
      >
        {{ value }}
      </text>
    </svg>
    <p
      v-if="value.length > 18"
      class="break-words text-sm font-semibold"
      :style="{ color }"
    >
      {{ value }}
    </p>
    <p
      class="truncate text-xs text-muted"
      :title="label"
    >
      {{ label }}
    </p>
  </div>
</template>
