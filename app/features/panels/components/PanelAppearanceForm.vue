<script setup lang="ts">
import type { Panel } from '#shared/domain/panel'
import { visualizationCatalog, panelUsesQueries } from '#shared/domain/panel'

const { t, translate } = useLocalization()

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
    :aria-label="t('panels.panelAppearance')"
  >
    <div class="space-y-space-lg p-space-lg">
      <UFormField :label="t('panels.visualization')">
        <USelect
          v-model="draft.type"
          :items="visualizationCatalog.map(item => ({ label: translate(item.label), value: item.value, icon: item.icon }))"
          :placeholder="t('common.selectAVisualization')"
          :aria-label="t('common.selectVisualization')"
          class="w-full"
        />
      </UFormField>
      <section class="space-y-space-md border-t border-default pt-space-lg">
        <h3 class="text-sm font-semibold text-highlighted">
          {{ t('panels.panelOptions') }}
        </h3>
        <UFormField :label="t('panels.title')">
          <UInput
            v-model="draft.title"
            :placeholder="t('panels.measurements')"
            :aria-label="t('panels.panelTitle')"
            class="w-full"
          />
        </UFormField>
        <UFormField :label="t('panels.description')">
          <UTextarea
            v-model="draft.note"
            :placeholder="t('panels.describeThisPanel')"
            class="w-full"
            :rows="2"
          />
        </UFormField>
        <UFormField
          v-if="draft.type === 'text'"
          :label="t('panels.textContent')"
        >
          <UTextarea
            v-model="options.text"
            :placeholder="t('panels.addNotesOrContext')"
            :rows="8"
            class="w-full"
          />
        </UFormField>
      </section>
      <section class="space-y-space-md border-t border-default pt-space-lg">
        <h3 class="text-sm font-semibold text-highlighted">
          {{ t('panels.panelLayout') }}
        </h3>
        <div class="grid grid-cols-pair gap-space-sm">
          <PanelNumberField
            v-model="draft.span"
            :label="t('panels.width')"
            :placeholder="t('panels.gridColumns')"
            :min="1"
            :max="columns"
            :step="1"
          />
          <PanelNumberField
            v-model="draft.height"
            :label="t('panels.height')"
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
