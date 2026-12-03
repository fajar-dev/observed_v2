<script setup lang="ts">
import type { Panel } from '#shared/domain/panel'
import { visualizationCatalog, panelUsesQueries } from '#shared/domain/panel'

defineProps<{ columns: 12 | 24 }>()
const draft = defineModel<Panel>({ required: true })
const options = computed({
  get: () => draft.value.options!,
  set: (value) => {
    draft.value.options = value
  }
})
const chart = computed(() => ['line', 'area', 'bar', 'pie'].includes(draft.value.type))
</script>

<template>
  <aside
    class="min-w-none border-l border-default bg-default lg:min-h-none lg:overflow-y-auto"
    aria-label="Panel appearance"
  >
    <div class="space-y-space-lg p-space-lg">
      <UFormField label="Visualization">
        <USelect
          v-model="draft.type"
          :items="visualizationCatalog.map(item => ({ label: item.label, value: item.value, icon: item.icon }))"
          placeholder="Select a visualization"
          aria-label="Select visualization"
          class="w-full"
        />
      </UFormField>
      <section class="space-y-space-md border-t border-default pt-space-lg">
        <h3 class="text-sm font-semibold text-highlighted">
          Panel options
        </h3>
        <UFormField label="Title">
          <UInput
            v-model="draft.title"
            placeholder="Measurements"
            aria-label="Panel title"
            class="w-full"
          />
        </UFormField>
        <UFormField label="Description">
          <UTextarea
            v-model="draft.note"
            placeholder="Describe this panel"
            class="w-full"
            :rows="2"
          />
        </UFormField>
        <UFormField
          v-if="draft.type === 'text'"
          label="Text content"
        >
          <UTextarea
            v-model="options.text"
            placeholder="Add notes or context"
            :rows="8"
            class="w-full"
          />
        </UFormField>
      </section>
      <section class="space-y-space-md border-t border-default pt-space-lg">
        <h3 class="text-sm font-semibold text-highlighted">
          Panel layout
        </h3>
        <div class="grid grid-cols-pair gap-space-sm">
          <PanelNumberField
            v-model="draft.span"
            label="Width"
            placeholder="Grid columns"
            :min="1"
            :max="columns"
            :step="1"
          />
          <PanelNumberField
            v-model="draft.height"
            label="Height"
            placeholder="5"
            :min="2"
            :max="100"
            :step="1"
          />
        </div>
      </section>
      <PanelImageOptions
        v-if="draft.type === 'image'"
        v-model="options"
      />
      <template v-if="panelUsesQueries(draft.type)">
        <PanelStandardOptions v-model="options" />
        <PanelValueMappings v-model="options.valueMappings" />
        <PanelThresholdOptions
          v-model="options"
          :allow-palette="chart"
        />
        <PanelChartOptions
          v-if="chart"
          v-model="options"
          :type="draft.type"
        />
        <PanelDisplayOptions
          v-model="options"
          :type="draft.type"
        />
      </template>
    </div>
  </aside>
</template>
