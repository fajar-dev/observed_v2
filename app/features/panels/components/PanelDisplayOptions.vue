<script setup lang="ts">
import type { Panel, PanelOptions } from '#shared/domain/panel'

defineProps<{ type: Panel['type'] }>()
const options = defineModel<PanelOptions>({ required: true })
</script>

<template>
  <section
    v-if="type === 'stat'"
    class="space-y-space-md border-t border-default pt-space-lg"
  >
    <h3 class="text-sm font-semibold text-highlighted">
      Metric display
    </h3>
    <UFormField label="Text mode">
      <USelect
        v-model="options.statTextMode"
        :items="[{ label: 'Auto', value: 'auto' }, { label: 'Value', value: 'value' }, { label: 'Name', value: 'name' }, { label: 'Value and name', value: 'value_and_name' }, { label: 'None', value: 'none' }]"
        placeholder="Auto"
        class="w-full"
      />
    </UFormField>
    <UFormField label="Color display">
      <USelect
        v-model="options.statColorMode"
        :items="[{ label: 'Value', value: 'value' }, { label: 'Background', value: 'background' }, { label: 'None', value: 'none' }]"
        placeholder="Value"
        class="w-full"
      />
    </UFormField>
    <UFormField label="Sparkline">
      <USelect
        v-model="options.statGraphMode"
        :items="[{ label: 'Off', value: 'none' }, { label: 'Area', value: 'area' }]"
        placeholder="Off"
        class="w-full"
      />
    </UFormField>
  </section>
  <section
    v-if="type === 'table'"
    class="space-y-space-md border-t border-default pt-space-lg"
  >
    <h3 class="text-sm font-semibold text-highlighted">
      Table display
    </h3>
    <USwitch
      :model-value="options.tableShowHeader !== false"
      label="Show table header"
      size="sm"
      @update:model-value="options.tableShowHeader = $event"
    />
    <UFormField label="Cell height">
      <USelect
        v-model="options.tableCellHeight"
        :items="[{ label: 'Compact', value: 'sm' }, { label: 'Comfortable', value: 'md' }, { label: 'Spacious', value: 'lg' }]"
        placeholder="Compact"
        class="w-full"
      />
    </UFormField>
    <UFormField label="Text alignment">
      <USelect
        v-model="options.tableAlign"
        :items="['auto', 'left', 'center', 'right']"
        placeholder="Auto"
        class="w-full"
      />
    </UFormField>
    <UFormField label="Cell display">
      <USelect
        v-model="options.tableCellMode"
        :items="[{ label: 'Auto', value: 'auto' }, { label: 'Colored text', value: 'color-text' }, { label: 'Colored background', value: 'color-background' }, { label: 'Gauge', value: 'gauge' }]"
        placeholder="Auto"
        class="w-full"
      />
    </UFormField>
  </section>
</template>
