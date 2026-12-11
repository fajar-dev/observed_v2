<script setup lang="ts">
import type { ThresholdSettings } from '#shared/domain/threshold'
import { calculationItems } from '../utils/panel-options'

const { t, translate, localizeOptions } = useLocalization()
defineProps<{
  chart?: boolean
  bar?: boolean
  gauge?: boolean
  formatting?: boolean
  calculation?: boolean
  range?: boolean
}>()
const settings = defineModel<ThresholdSettings>({ required: true })
const labels = computed({
  get: () =>
    settings.value.thresholdShowLabels === undefined
      ? '@inherit'
      : settings.value.thresholdShowLabels
        ? 'show'
        : 'hide',
  set: (value: string) => {
    settings.value.thresholdShowLabels = value === '@inherit' ? undefined : value === 'show'
  }
})

function reducer(value: string) {
  settings.value.reducer = calculationItems.find(item => item.value === value)?.value
}
</script>

<template>
  <div class="space-y-space-md">
    <UFormField
      v-if="chart"
      :label="t('panels.thresholdDisplay')"
    >
      <USelect
        v-model="settings.thresholdDisplay"
        :content="{ position: 'item-aligned' }"
        :items="[{ value: 'off', label: t('panels.off') }, { value: 'lines', label: t('panels.thresholdLines') }, { value: 'segments', label: t(bar ? 'panels.thresholdBars' : 'panels.thresholdSegments') }, { value: 'both', label: t('panels.thresholdBoth') }]"
        :placeholder="t('panels.inherit')"
        class="w-full"
      />
    </UFormField>
    <UFormField
      v-else
      :label="t('panels.colorMode')"
    >
      <USelect
        v-model="settings.colorMode"
        :content="{ position: 'item-aligned' }"
        :items="[{ value: 'fixed', label: t('panels.fixedColor') }, { value: 'thresholds', label: t('panels.byThresholds') }]"
        :placeholder="t('panels.byThresholds')"
        class="w-full"
      />
    </UFormField>
    <UFormField
      v-if="!chart || settings.thresholdDisplay === 'segments' || settings.thresholdDisplay === 'both'"
      :label="t('panels.baseColor')"
    >
      <ColorField
        v-model="settings.color"
        :label="t('panels.baseColor')"
      />
    </UFormField>
    <template v-if="chart ? settings.thresholdDisplay !== 'off' : settings.colorMode !== 'fixed'">
      <ThresholdRulesEditor v-model="settings" />
    </template>
    <template
      v-if="chart && (settings.thresholdDisplay === 'lines' || settings.thresholdDisplay === 'both')"
    >
      <UFormField :label="t('panels.thresholdLineStyle')">
        <USelect
          v-model="settings.thresholdLineStyle"
          :content="{ position: 'item-aligned' }"
          :items="['solid', 'dashed', 'dotted'].map(value => ({ value, label: translate(value[0]!.toUpperCase() + value.slice(1)) }))"
          :placeholder="t('panels.inherit')"
          class="w-full"
        />
      </UFormField>
      <UFormField :label="t('panels.thresholdShowLabels')">
        <USelect
          v-model="labels"
          :placeholder="t('common.selectFieldValue', { field: t('panels.thresholdShowLabels') })"
          :content="{ position: 'item-aligned' }"
          :items="[{ value: '@inherit', label: t('panels.inherit') }, { value: 'show', label: t('panels.showLimitLabels') }, { value: 'hide', label: t('panels.hideLimitLabels') }]"
          class="w-full"
        />
      </UFormField>
    </template>
    <UAccordion
      v-if="formatting !== false"
      :items="[{ label: t('panels.overrideFormatting'), value: 'format', slot: 'format' }]"
    >
      <template #format-body>
        <div class="space-y-space-md">
          <PanelUnitField
            v-model="settings.unit"
            optional
          />
          <PanelNumberField
            v-model="settings.decimals"
            :label="t('panels.decimals')"
            :placeholder="t('panels.inherit')"
            :min="0"
            :max="8"
            :step="1"
          />
          <UFormField
            v-if="!chart && calculation !== false"
            :label="t('panels.calculation')"
          >
            <USelect
              :content="{ position: 'item-aligned' }"
              :model-value="settings.reducer"
              :items="[{ label: t('panels.inherit'), value: '@inherit' }, ...localizeOptions(calculationItems)]"
              :placeholder="t('panels.inherit')"
              class="w-full"
              @update:model-value="reducer"
            />
          </UFormField>
        </div>
      </template>
    </UAccordion>
    <FormFieldGrid
      v-if="range !== false && (settings.thresholdMode === 'percentage' || gauge)"
      class="grid-cols-pair gap-space-sm"
    >
      <PanelNumberField
        v-model="settings.min"
        :label="t('panels.min')"
        :placeholder="t('panels.inherit')"
      />
      <PanelNumberField
        v-model="settings.max"
        :label="t('panels.max')"
        :placeholder="t('panels.inherit')"
      />
    </FormFieldGrid>
  </div>
</template>
