<script setup lang="ts">
import type { PanelOptions, Panel } from '#shared/domain/panel'
import { visualizationCapabilities } from '../domain/visualization-capabilities'
import type { ThresholdSettings } from '#shared/domain/threshold'
import {
  chartThresholdDisplay,
  newThresholdSettings
} from '~/features/queries/domain/threshold-settings'

const { t, translate } = useLocalization()
const props = defineProps<{
  fields?: string[]
  queryIndices?: number[]
  type: Panel['type']
}>()
const options = defineModel<PanelOptions>({ required: true })
const chart = computed(() => visualizationCapabilities(props.type).axes)
const scope = ref('@panel')
const scopeIndex = computed(() => (scope.value === '@panel' ? undefined : Number(scope.value)))
const axisType = computed(() =>
  props.type === 'area' || props.type === 'bar' ? props.type : 'line'
)
const seriesMode = computed({
  get: () => (options.value.colorMode === 'fixed' ? 'fixed' : 'palette'),
  set: (value: 'fixed' | 'palette') => {
    options.value.colorMode = value
  }
})
const baseColor = computed({
  get: () =>
    chart.value ? (options.value.thresholdBaseColor ?? options.value.color) : options.value.color,
  set: (value: string) => {
    if (chart.value) {
      options.value.thresholdBaseColor = value
    } else {
      options.value.color = value
    }
  }
})
const display = computed({
  get: () => chartThresholdDisplay(axisType.value, options.value),
  set: (value) => {
    options.value.thresholdDisplay = value
  }
})
const liveRules = computed<ThresholdSettings>(() => ({
  ...newThresholdSettings(options.value),
  thresholds: options.value.thresholds
}))

function updateRules(value: ThresholdSettings) {
  baseColor.value = value.color
  Object.assign(options.value, {
    thresholdMode: value.thresholdMode,
    thresholds: value.thresholds
  })
}

const inherited = computed({
  get: () =>
    scopeIndex.value === undefined || !options.value.queryThresholds?.[String(scopeIndex.value)],
  set: (value: boolean) => {
    if (scopeIndex.value === undefined) {
      return
    }

    const record = { ...options.value.queryThresholds }

    if (value) {
      Reflect.deleteProperty(record, String(scopeIndex.value))
    } else {
      record[String(scopeIndex.value)] = {
        ...newThresholdSettings(options.value),
        thresholdDisplay: chart.value ? display.value : undefined
      }
    }

    options.value.queryThresholds = record
  }
})
const custom = computed(() =>
  scopeIndex.value === undefined
    ? undefined
    : options.value.queryThresholds?.[String(scopeIndex.value)]
)
watch(
  () => props.queryIndices,
  (indices) => {
    if (scopeIndex.value !== undefined && !indices?.includes(scopeIndex.value)) {
      scope.value = '@panel'
    }
  }
)

function numericMode(value: string) {
  if (value === 'fixed' || value === 'thresholds') {
    options.value.colorMode = value
    options.value.fieldOptions = Object.fromEntries(
      Object.entries(options.value.fieldOptions ?? {}).map(([name, item]) => {
        const rest = { ...item }
        delete rest.color

        return [name, rest]
      })
    )
  }
}
</script>

<template>
  <section class="space-y-space-md">
    <template v-if="chart">
      <UFormField :label="t('panels.seriesColorMode')">
        <template #hint>
          <FieldHelp :text="t('panels.seriesColorHelp')" />
        </template>
        <USelect
          v-model="seriesMode"
          :placeholder="t('common.selectFieldValue', { field: t('panels.seriesColorMode') })"
          :content="{ position: 'item-aligned' }"
          :items="[{ value: 'palette', label: t('panels.palette') }, { value: 'fixed', label: t('panels.fixedColor') }]"
          class="w-full"
        />
      </UFormField>
      <PanelPaletteOptions
        v-if="seriesMode === 'palette'"
        v-model="options"
        :fields="fields ?? []"
        :query-indices="queryIndices"
      />
      <UFormField
        v-else
        :label="t('panels.seriesColor')"
      >
        <ColorField
          v-model="options.color"
          :label="t('panels.seriesColor')"
        />
      </UFormField>
    </template>
    <UFormField
      v-if="(queryIndices?.length ?? 0) > 1 || Object.keys(options.queryThresholds ?? {}).length"
      :label="t('panels.thresholdScope')"
    >
      <template #hint>
        <FieldHelp :text="t('panels.thresholdScopeHelp')" />
      </template>
      <USelect
        v-model="scope"
        :placeholder="t('common.selectFieldValue', { field: t('panels.thresholdScope') })"
        :content="{ position: 'item-aligned' }"
        :items="[{ value: '@panel', label: t('panels.panelDefaults') }, ...(queryIndices ?? []).map(index => ({ value: String(index), label: t('queries.queryName', { query: String.fromCharCode(65 + index) }) + (options.queryAliases?.[String(index)] ? ' · ' + options.queryAliases[String(index)] : '') }))]"
        class="w-full"
      />
    </UFormField>
    <template v-if="scopeIndex !== undefined">
      <div class="flex items-center gap-space-sm">
        <USwitch
          v-model="inherited"
          :label="t('panels.useDefaultThresholds')"
        /><FieldHelp :text="t('panels.queryThresholdInheritance')" />
      </div>
      <ThresholdOverrideEditor
        v-if="custom"
        :model-value="custom"
        :chart="chart"
        :bar="type === 'bar'"
        :calculation="type !== 'table'"
        :gauge="type === 'gauge' || type === 'bargauge'"
        @update:model-value="options.queryThresholds![String(scopeIndex)] = $event"
      />
    </template>
    <template v-else>
      <UFormField
        v-if="chart"
        :label="t('panels.thresholdDisplay')"
      >
        <template #hint>
          <FieldHelp :text="t('panels.thresholdDisplayHelp')" />
        </template>
        <USelect
          v-model="display"
          :placeholder="t('common.selectFieldValue', { field: t('panels.thresholdDisplay') })"
          :content="{ position: 'item-aligned' }"
          :items="[{ value: 'off', label: t('panels.off') }, { value: 'lines', label: t('panels.thresholdLines') }, { value: 'segments', label: t(type === 'bar' ? 'panels.thresholdBars' : 'panels.thresholdSegments') }, { value: 'both', label: t('panels.thresholdBoth') }]"
          class="w-full"
        />
      </UFormField>
      <UFormField
        v-else
        :label="t('panels.colorMode')"
      >
        <USelect
          :placeholder="t('common.selectFieldValue', { field: t('panels.colorMode') })"
          :content="{ position: 'item-aligned' }"
          :model-value="options.colorMode"
          :items="[{ value: 'fixed', label: t('panels.fixedColor') }, { value: 'thresholds', label: t('panels.byThresholds') }]"
          class="w-full"
          @update:model-value="numericMode"
        />
      </UFormField>
      <template v-if="!chart || display !== 'off'">
        <UFormField
          v-if="!chart || display === 'segments' || display === 'both'"
          :label="t('panels.baseColor')"
        >
          <ColorField
            v-model="baseColor"
            :label="t('panels.baseColor')"
          />
        </UFormField>
        <ThresholdRulesEditor
          v-if="chart || options.colorMode !== 'fixed'"
          :model-value="liveRules"
          @update:model-value="updateRules"
        />
        <template v-if="chart && (display === 'lines' || display === 'both')">
          <UFormField :label="t('panels.thresholdLineStyle')">
            <USelect
              v-model="options.thresholdLineStyle"
              :content="{ position: 'item-aligned' }"
              :items="['solid', 'dashed', 'dotted'].map(value => ({ value, label: translate(value[0]!.toUpperCase() + value.slice(1)) }))"
              :placeholder="translate('Dashed')"
              class="w-full"
            />
          </UFormField>
          <USwitch
            :model-value="options.thresholdShowLabels !== false"
            :label="t('panels.thresholdShowLabels')"
            @update:model-value="options.thresholdShowLabels = $event"
          />
        </template>
      </template>
    </template>
  </section>
</template>
