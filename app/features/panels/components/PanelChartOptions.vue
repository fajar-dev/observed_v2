<script setup lang="ts">
import type { Panel, PanelOptions } from '#shared/domain/panel'

defineProps<{ type: Panel['type'] }>()
const options = defineModel<PanelOptions>({ required: true })
</script>

<template>
  <section class="space-y-space-md border-t border-default pt-space-lg">
    <h3 class="text-sm font-semibold text-highlighted">
      Legend and tooltip
    </h3>
    <USwitch
      v-model="options.legend"
      label="Show legend"
      size="sm"
    />
    <template v-if="options.legend">
      <UFormField label="Legend placement">
        <USelect
          v-model="options.legendPlacement"
          :items="['bottom', 'right']"
          placeholder="Bottom"
          class="w-full"
        />
      </UFormField>
      <PanelNumberField
        v-if="options.legendPlacement === 'right'"
        v-model="options.legendWidth"
        label="Legend width"
        placeholder="240"
        :min="100"
        :max="600"
      />
      <UFormField label="Legend display">
        <USelect
          v-model="options.legendMode"
          :items="['list', 'table']"
          placeholder="List"
          class="w-full"
        />
      </UFormField>
      <UFormField
        v-if="options.legendMode === 'table'"
        label="Legend calculations"
      >
        <USelect
          v-model="options.legendCalculations"
          :items="['last', 'lastNotNull', 'mean', 'min', 'max', 'sum', 'count']"
          multiple
          placeholder="Select calculations"
          class="w-full"
        />
      </UFormField>
    </template>
    <UFormField
      v-if="type !== 'pie'"
      label="Tooltip mode"
    >
      <USelect
        v-model="options.tooltipMode"
        :items="[{ label: 'Nearest series', value: 'single' }, { label: 'All series', value: 'multi' }]"
        placeholder="Nearest series"
        class="w-full"
      />
    </UFormField>
  </section>
  <section
    v-if="type !== 'pie'"
    class="space-y-space-md border-t border-default pt-space-lg"
  >
    <h3 class="text-sm font-semibold text-highlighted">
      Graph and axes
    </h3>
    <template v-if="type !== 'bar'">
      <PanelNumberField
        v-model="options.lineWidth"
        label="Line width"
        placeholder="1"
        :min="0"
        :max="6"
        :step="0.25"
      />
      <UFormField label="Line interpolation">
        <USelect
          v-model="options.lineInterpolation"
          :items="[{ label: 'Linear', value: 'linear' }, { label: 'Smooth', value: 'smooth' }, { label: 'Step before', value: 'stepBefore' }, { label: 'Step after', value: 'stepAfter' }]"
          placeholder="Linear"
          class="w-full"
        />
      </UFormField>
    </template>
    <PanelNumberField
      v-if="type === 'area'"
      v-model="options.fill"
      label="Fill opacity"
      placeholder="15"
      :min="0"
      :max="100"
    />
    <UFormField label="Stacking">
      <USelect
        v-model="options.stacking"
        :items="[{ label: 'Off', value: 'none' }, { label: 'Normal', value: 'normal' }]"
        placeholder="Off"
        class="w-full"
      />
    </UFormField>
    <UFormField label="Left axis label">
      <UInput
        v-model="options.axisLabel"
        placeholder="Value"
        class="w-full"
      />
    </UFormField>
    <UFormField label="Right axis label">
      <UInput
        v-model="options.rightAxisLabel"
        placeholder="Secondary value"
        class="w-full"
      />
    </UFormField>
  </section>
</template>
