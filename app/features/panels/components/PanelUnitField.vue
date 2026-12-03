<script setup lang="ts">
import { unitItems } from '~/features/panels/utils/panel-options'

const value = defineModel<string>({ required: true })
withDefaults(defineProps<{ label?: string }>(), { label: 'Unit' })
const selection = computed({
  get: () => (unitItems.some(item => item.value === value.value) ? value.value : '@custom'),
  set: (unit: string) => {
    value.value = unit === '@custom' ? 'suffix:' : unit
  }
})
</script>

<template>
  <div class="space-y-space-sm">
    <UFormField :label="label">
      <USelect
        v-model="selection"
        :items="unitItems"
        placeholder="Select a unit"
        :aria-label="label"
        class="w-full"
      />
    </UFormField>
    <UFormField
      v-if="selection === '@custom'"
      label="Custom unit format"
    >
      <UInput
        v-model="value"
        placeholder="suffix:mm, prefix:$ or currency:USD"
        class="w-full"
      />
    </UFormField>
  </div>
</template>
