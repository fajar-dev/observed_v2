<script setup lang="ts">
import { panelFormContext } from '../domain/panel-form-context'
import type { Panel, PanelOptions } from '#shared/domain/panel'

const { t, translate } = useLocalization()
const props = defineProps<{
  type: Panel['type']
  seriesCount?: number
}>()
const options = defineModel<PanelOptions>({ required: true })
const context = computed(() => panelFormContext(props.type, options.value, props.seriesCount))
</script>

<template>
  <section class="space-y-space-md">
    <USwitch
      v-if="context.grid"
      :model-value="options.showGrid !== false"
      :label="translate('Show grid')"
      @update:model-value="options.showGrid=$event"
    />
    <USwitch
      :model-value="options.showAxes !== false"
      :label="translate('Show axes')"
      @update:model-value="options.showAxes=$event"
    />
    <USwitch
      v-if="type!=='bar'"
      v-model="options.showPoints"
      :label="translate('Show sample points')"
    />
    <PanelNumberField
      v-if="type !== 'bar' && options.showPoints"
      v-model="options.pointSize"
      :label="t('panels.pointSize')"
      :min="2"
      :max="12"
      placeholder="5"
    />
    <PanelNumberField
      v-if="type === 'bar'"
      v-model="options.barWidth"
      :label="t('panels.barWidth')"
      :help="t('panels.barWidthHelp')"
      :min="1"
      :max="100"
    />
    <USwitch
      v-if="type === 'bar'"
      v-model="options.barShowValues"
      :label="t('panels.barShowValues')"
    />
    <UFormField
      v-if="type === 'area' && options.colorMode !== 'thresholds'"
      :label="t('panels.areaFill')"
    >
      <USelect
        v-model="options.areaFill"
        :items="[{ value: 'solid', label: t('panels.solidFill') }, { value: 'gradient', label: t('panels.gradientFill') }]"
        :placeholder="t('panels.solidFill')"
        class="w-full"
      />
    </UFormField>
    <UFormField
      v-if="type!=='bar'"
      :label="translate('Stroke style')"
    >
      <USelect
        v-model="options.strokeStyle"
        :items="['solid', 'dashed', 'dotted'].map(value => ({ value, label: translate(value[0]!.toUpperCase()+value.slice(1)) }))"
        :placeholder="translate('Solid')"
        class="w-full"
      />
    </UFormField>
    <PanelNumberField
      v-if="type==='bar'"
      v-model="options.barRadius"
      :label="translate('Bar corner radius')"
      :min="0"
      :max="20"
    />
    <FormFieldGrid class="grid-cols-pair gap-space-sm">
      <PanelNumberField
        v-model="options.min"
        :label="t('panels.min')"
      />
      <PanelNumberField
        v-model="options.max"
        :label="t('panels.max')"
      />
    </FormFieldGrid>
    <template v-if="type !== 'bar'">
      <PanelNumberField
        v-model="options.lineWidth"
        :label="t('panels.lineWidth')"
        placeholder="1"
        :min="0"
        :max="6"
        :step="0.25"
      />
      <UFormField :label="t('panels.lineInterpolation')">
        <USelect
          v-model="options.lineInterpolation"
          :items="[{ label: t('panels.linear'), value: 'linear' }, { label: t('panels.smooth'), value: 'smooth' }, { label: t('panels.stepBefore'), value: 'stepBefore' }, { label: t('panels.stepAfter'), value: 'stepAfter' }]"
          :placeholder="t('panels.linear')"
          class="w-full"
        />
      </UFormField>
    </template>
    <PanelNumberField
      v-if="type === 'area'"
      v-model="options.fill"
      :label="t('panels.fillOpacity')"
      placeholder="15"
      :min="0"
      :max="100"
    />
    <UFormField
      v-if="context.stacking"
      :label="t('panels.stacking')"
    >
      <template #hint>
        <PanelFieldHelp :text="t('panels.stackingHelp')" />
      </template>
      <USelect
        v-model="options.stacking"
        :items="[{ label: t('panels.off'), value: 'none' }, { label: t('panels.normal'), value: 'normal' }]"
        :placeholder="t('panels.off')"
        class="w-full"
      />
    </UFormField>
    <UFormField
      v-if="context.axisLabels"
      :label="t('panels.leftAxisLabel')"
    >
      <UInput
        v-model="options.axisLabel"
        :placeholder="t('panels.value')"
        class="w-full"
      />
    </UFormField>
    <UFormField
      v-if="context.axisLabels && options.rightAxisFields?.length"
      :label="t('panels.rightAxisLabel')"
    >
      <UInput
        v-model="options.rightAxisLabel"
        :placeholder="t('panels.secondaryValue')"
        class="w-full"
      />
    </UFormField>
  </section>
</template>
