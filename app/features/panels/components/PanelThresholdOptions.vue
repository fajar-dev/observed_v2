<script setup lang="ts">
import type { PanelOptions } from '#shared/domain/panel'

defineProps<{ allowPalette?: boolean }>()
const options = defineModel<PanelOptions>({ required: true })

function add() {
  if (options.value.thresholds.length >= 10) {
    return
  }

  const highest = Math.max(0, ...options.value.thresholds.map(item => item.value))
  options.value.thresholds.push({
    value: options.value.thresholds.length ? highest + 20 : 80,
    color: '#f2495c'
  })
}
</script>

<template>
  <section class="space-y-space-md border-t border-default pt-space-lg">
    <h3 class="text-sm font-semibold text-highlighted">
      Colors and thresholds
    </h3>
    <UFormField label="Color mode">
      <USelect
        v-model="options.colorMode"
        :items="[...(allowPalette ? [{ label: 'Palette', value: 'palette' }] : []), { label: 'Fixed color', value: 'fixed' }, { label: 'By thresholds', value: 'thresholds' }]"
        placeholder="Automatic"
        class="w-full"
      />
    </UFormField>
    <UFormField :label="options.colorMode === 'thresholds' ? 'Base color' : 'Series color'">
      <ColorField
        v-model="options.color"
        label="Base color"
      />
    </UFormField>
    <template v-if="options.colorMode === 'palette'">
      <PanelPaletteOptions v-model="options" />
    </template>
    <template v-if="options.colorMode === 'thresholds'">
      <UFormField label="Threshold mode">
        <USelect
          v-model="options.thresholdMode"
          :items="[{ label: 'Absolute value', value: 'absolute' }, { label: 'Percentage of range', value: 'percentage' }]"
          placeholder="Absolute value"
          class="w-full"
        />
      </UFormField>
      <p class="text-xs text-muted">
        The base color applies below the first threshold. Each threshold applies at or above its
        value.
      </p>
      <p
        v-if="options.thresholdMode === 'percentage'"
        class="text-xs text-muted"
      >
        Percentages use Min and Max. Set the range explicitly when your values are not between 0 and
        100.
      </p>
      <div
        v-for="(threshold, index) in options.thresholds"
        :key="index"
        class="space-y-space-sm rounded-md border border-default p-space-sm"
      >
        <PanelNumberField
          v-model="threshold.value"
          :label="'Threshold ' + (index + 1) + ' value'"
          placeholder="Enter a starting value"
        />
        <div class="flex items-center justify-between gap-space-sm">
          <ColorField
            v-model="threshold.color"
            :label="'Threshold ' + (index + 1) + ' color'"
          />
          <UButton
            size="sm"
            icon="i-lucide-x"
            :aria-label="'Remove threshold ' + (index + 1)"
            color="neutral"
            variant="ghost"
            @click="options.thresholds.splice(index, 1)"
          />
        </div>
      </div>
      <UButton
        size="sm"
        label="Add threshold"
        icon="i-lucide-plus"
        color="neutral"
        variant="outline"
        :disabled="options.thresholds.length >= 10"
        @click="add"
      />
    </template>
  </section>
</template>
