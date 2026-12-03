<script setup lang="ts">
import type { PanelOptions } from '#shared/domain/panel'
import { calculationItems } from '~/features/panels/utils/panel-options'

const options = defineModel<PanelOptions>({ required: true })
</script>

<template>
  <section class="space-y-space-md border-t border-default pt-space-lg">
    <h3 class="text-sm font-semibold text-highlighted">
      Standard options
    </h3>
    <PanelUnitField v-model="options.unit" />
    <div class="grid grid-cols-pair gap-space-sm">
      <PanelNumberField
        v-model="options.min"
        label="Min"
      />
      <PanelNumberField
        v-model="options.max"
        label="Max"
      />
    </div>
    <PanelNumberField
      v-model="options.decimals"
      label="Decimals"
      placeholder="2"
      :min="0"
      :max="8"
      :step="1"
    />
    <UFormField label="Calculation">
      <USelect
        v-model="options.reducer"
        :items="calculationItems"
        placeholder="Latest value"
        class="w-full"
      />
    </UFormField>
    <UFormField label="Display name">
      <UInput
        v-model="options.displayName"
        placeholder="Auto or ${__field.name}"
        class="w-full"
      />
    </UFormField>
  </section>
</template>
