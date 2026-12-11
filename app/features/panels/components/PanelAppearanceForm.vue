<script setup lang="ts">
import type { Panel } from '#shared/domain/panel'
import { visualizationCapabilities } from '../domain/visualization-capabilities'

import { panelFormContext } from '../domain/panel-form-context'

const { t, translate } = useLocalization()
const props = defineProps<{
  seriesCount?: number
  hasHistory?: boolean
  queryIndices?: number[]
  fields: string[]
  sensorSeries?: {
    label: string
    value: string
  }[]
}>()
const draft = defineModel<Panel>({ required: true })
const options = computed({
  get: () => draft.value.options!,
  set: (value) => {
    draft.value.options = value
  }
})
const capabilities = computed(() => visualizationCapabilities(draft.value.type))
const context = computed(() => panelFormContext(draft.value.type, options.value, props.seriesCount))
const expanded = ref(['format', 'display'])
const sections = computed(() => [
  {
    label: t('panels.valueFormat'),
    value: 'format',
    slot: 'format'
  },
  ...(capabilities.value.metric || capabilities.value.table || capabilities.value.gauge
    ? [
        {
          label: capabilities.value.gauge
            ? translate('Gauge style')
            : t(capabilities.value.metric ? 'panels.metricDisplay' : 'panels.tableDisplay'),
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
  ...(context.value.colors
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
      <LazyPanelStyleOptions v-model="draft" />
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
      <PanelSensorMapOptions
        v-if="draft.type==='sensor-map'"
        v-model="options"
        :series="sensorSeries ?? []"
      />
      <FormFieldGrid
        v-if="draft.type==='text'"
        class="grid-cols-pair gap-space-sm"
      >
        <UFormField :label="translate('Text size')">
          <USelect
            v-model="options.textSize"
            :placeholder="t('common.selectFieldValue', { field: translate('Text size') })"
            :items="[{ label: translate('Small'), value: 'sm' }, { label: translate('Normal'), value: 'md' }, { label: translate('Large'), value: 'lg' }]"
            class="w-full"
          />
        </UFormField>
        <UFormField :label="translate('Alignment')">
          <USelect
            v-model="options.textAlign"
            :placeholder="t('common.selectFieldValue', { field: translate('Alignment') })"
            :items="['left', 'center', 'right'].map(value => ({ value, label: translate(value[0]!.toUpperCase()+value.slice(1)) }))"
            class="w-full"
          />
        </UFormField>
      </FormFieldGrid>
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
            :has-history="hasHistory"
          />
        </template>
        <template #graph-body>
          <PanelAxisOptions
            v-model="options"
            :series-count="seriesCount"
            :type="draft.type"
          />
        </template>
        <template #legend-body>
          <PanelLegendOptions
            v-model="options"
            :allow-comparison="context.tooltipMode"
          />
        </template>
        <template #colors-body>
          <PanelThresholdOptions
            v-model="options"
            :fields="fields"
            :query-indices="queryIndices"
            :type="draft.type"
          />
        </template>
        <template #labels-body>
          <PanelValueMappings
            v-model="options.valueMappings"
            :allow-color="context.mappingColors"
          />
        </template>
      </UAccordion>
    </div>
  </aside>
</template>
