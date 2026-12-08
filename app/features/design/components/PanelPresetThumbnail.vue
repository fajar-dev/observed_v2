<script setup lang="ts">
import type { PanelPreset } from '#shared/domain/design-catalog'
import { panelSurfaceStyle } from '../utils/design-style'

const props = defineProps<{ preset: PanelPreset }>()
const trend = computed(() => {
  const curve = props.preset.options.lineInterpolation

  if (curve === 'stepBefore' || curve === 'stepAfter') {
    return 'M4 50 H35 V36 H70 V18 H105 V42 H132 V28 H156 V10'
  }

  if (curve === 'smooth') {
    return 'M4 50 Q20 30 35 40 T70 24 T105 36 T156 10'
  }

  return 'M4 50 L35 36 L70 18 L105 42 L132 28 L156 10'
})
</script>

<template>
  <div
    class="flex h-compact w-full shrink-none items-center justify-center overflow-hidden rounded-md p-space-sm"
    :style="panelSurfaceStyle(preset.options.surface)"
    aria-hidden="true"
  >
    <svg
      :style="{ color: preset.options.color ?? preset.options.surface?.accent ?? 'var(--ui-primary)' }"
      viewBox="0 0 160 64"
      class="h-full w-full text-primary"
    >
      <template v-if="preset.type === 'line' || preset.type === 'area'">
        <path
          v-if="preset.type === 'area'"
          :d="trend + ' L156 64 L4 64Z'"
          fill="currentColor"
          opacity="0.18"
        />
        <path
          :d="trend"
          fill="none"
          stroke="currentColor"
          :stroke-width="preset.options.lineWidth ?? 2"
          :stroke-dasharray="preset.options.strokeStyle === 'dashed' ? '6 4' : preset.options.strokeStyle === 'dotted' ? '2 3' : undefined"
        />
        <template v-if="preset.options.showPoints">
          <circle
            v-for="point in [[4, 50], [35, 36], [70, 18], [105, 42], [132, 28], [156, 10]]"
            :key="point[0]"
            :cx="point[0]"
            :cy="point[1]"
            r="3"
            fill="currentColor"
          />
        </template>
      </template>
      <template v-else-if="preset.type === 'bargauge'">
        <path
          v-for="(width, index) in [120, 90, 140]"
          :key="index"
          :d="'M8 '+(12+index*20)+' h'+width"
          stroke="currentColor"
          stroke-width="11"
          :stroke-dasharray="preset.options.barGaugeStyle === 'segments' ? '8 3' : undefined"
          :opacity="0.5+index*0.2"
        />
      </template>
      <template v-else-if="preset.type === 'bar'">
        <rect
          v-for="(height, index) in [24, 42, 30, 55, 38, 60]"
          :key="index"
          :x="8+index*25"
          :y="64-height"
          width="16"
          :height="height"
          :rx="preset.options.barRadius ?? 3"
          fill="currentColor"
          :opacity="0.4+index*0.1"
        />
      </template>
      <template v-else-if="preset.type === 'gauge'">
        <circle
          v-if="['ring', 'segmented'].includes(preset.options.gaugeStyle ?? '')"
          cx="80"
          cy="32"
          r="25"
          fill="none"
          stroke="currentColor"
          stroke-width="7"
          :stroke-dasharray="preset.options.gaugeStyle === 'segmented' ? '7 3' : '115 160'"
        />
        <path
          v-else
          d="M40 54 A40 40 0 0 1 120 54"
          fill="none"
          stroke="currentColor"
          stroke-width="8"
          :stroke-dasharray="preset.options.gaugeStyle === 'segmented' ? '8 4' : undefined"
        />
        <path
          v-if="preset.options.gaugeStyle === 'dial'"
          d="M80 54 L100 20"
          stroke="currentColor"
          stroke-width="3"
        />
        <text
          x="80"
          y="42"
          fill="currentColor"
          font-size="18"
          text-anchor="middle"
        >
          68
        </text>
      </template>
      <template v-else-if="preset.type === 'stat'">
        <text
          x="80"
          y="36"
          text-anchor="middle"
          font-size="28"
          fill="currentColor"
        >
          180
        </text>
        <path
          v-if="preset.options.statGraphMode === 'area'"
          d="M20 57 Q40 40 60 52 T100 45 T140 47"
          fill="none"
          stroke="currentColor"
          opacity="0.5"
        />
      </template>
      <template v-else-if="preset.type === 'table'">
        <rect
          v-for="row in 4"
          :key="row"
          x="8"
          :y="row*14-8"
          width="144"
          height="10"
          rx="2"
          fill="currentColor"
          :opacity="row===1?0.5:0.12"
        />
      </template>
      <template v-else-if="preset.type === 'text'">
        <rect
          x="8"
          y="12"
          width="90"
          height="8"
          rx="2"
          fill="currentColor"
        />
        <rect
          x="8"
          y="30"
          width="142"
          height="5"
          rx="2"
          fill="currentColor"
          opacity="0.3"
        />
        <rect
          x="8"
          y="44"
          width="116"
          height="5"
          rx="2"
          fill="currentColor"
          opacity="0.3"
        />
      </template>
      <template v-else>
        <path
          d="M8 52 L55 20 L92 42 L120 12 L152 52Z"
          fill="currentColor"
          opacity="0.2"
        />
        <path
          d="M8 46 H152 M35 46 L70 20 L105 46 L135 20"
          fill="none"
          stroke="currentColor"
        />
        <circle
          v-if="preset.type==='sensor-map'"
          cx="70"
          cy="20"
          r="6"
          fill="#16a34a"
        />
      </template>
    </svg>
  </div>
</template>
