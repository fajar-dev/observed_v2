<script setup lang="ts">
import type { Panel } from '#shared/domain/panel'
import {
  visualizationCapabilities,
  visualizationUsesColors
} from '../domain/visualization-capabilities'

const { t } = useLocalization()
defineProps<{ fields: string[] }>()
const draft = defineModel<Panel>({ required: true })
const options = computed({
  get: () => draft.value.options!,
  set: (value) => {
    draft.value.options = value
  }
})
const capabilities = computed(() => visualizationCapabilities(draft.value.type))
const expanded = ref(['format', 'display'])
const sections = computed(() => [
  {
    label: t('panels.valueFormat'),
    value: 'format',
    slot: 'format'
  },
  ...(capabilities.value.metric || capabilities.value.table
    ? [
        {
          label: t(capabilities.value.metric ? 'panels.metricDisplay' : 'panels.tableDisplay'),
          value: 'display',
          slot: 'display'
        }
      ]
    : []),
  ...(capabilities.value.axes
    ? [
        {
          label: t('panels.graphAndAxes'),
          value: 'graph',
          slot: 'graph'
        }
      ]
    : []),
  ...(capabilities.value.legend
    ? [
        {
          label: t('panels.legendAndTooltip'),
          value: 'legend',
          slot: 'legend'
        }
      ]
    : []),
  ...(visualizationUsesColors(draft.value.type, options.value)
    ? [
        {
          label: t('panels.colorsAndThresholds'),
          value: 'colors',
          slot: 'colors'
        }
      ]
    : []),
  {
    label: t('panels.valueLabels'),
    value: 'labels',
    slot: 'labels'
  }
])
</script>

<template>
  <aside
    class="min-w-none bg-default lg:min-h-none lg:overflow-y-auto lg:border-l lg:border-default"
    :aria-label="t('panels.panelAppearance')"
  >
    <div class="space-y-space-lg p-space-lg">
      <section class="space-y-space-md">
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
      </section>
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
      <PanelImageOptions
        v-if="draft.type === 'image'"
        v-model="options"
      />
      <UAccordion
        v-if="capabilities.queries"
        v-model="expanded"
        :items="sections"
        type="multiple"
        :unmount-on-hide="false"
        :ui="{ trigger: 'py-space-md text-sm font-medium', body: 'pb-space-lg text-sm' }"
      >
        <template #format-body>
          <PanelStandardOptions
            v-model="options"
            :type="draft.type"
          />
        </template>
        <template #display-body>
          <PanelDisplayOptions
            v-model="options"
            :type="draft.type"
          />
        </template>
        <template #graph-body>
          <PanelAxisOptions
            v-model="options"
            :type="draft.type"
          />
        </template>
        <template #legend-body>
          <PanelLegendOptions v-model="options" />
        </template>
        <template #colors-body>
          <PanelThresholdOptions
            v-model="options"
            :fields="fields"
            :allow-palette="capabilities.legend"
            :show-calculation="!capabilities.calculation"
          />
        </template>
        <template #labels-body>
          <PanelValueMappings
            v-model="options.valueMappings"
            :allow-color="capabilities.metric || capabilities.gauge || capabilities.table"
          />
        </template>
      </UAccordion>
    </div>
  </aside>
</template>
