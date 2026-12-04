<script setup lang="ts">
import type { Panel, PanelOptions } from '#shared/domain/panel'

const { t, localizeChoices } = useLocalization()

defineProps<{ type: Panel['type'] }>()
const options = defineModel<PanelOptions>({ required: true })
</script>

<template>
  <section class="space-y-space-md border-t border-default pt-space-lg">
    <h3 class="text-sm font-semibold text-highlighted">
      {{ t('panels.legendAndTooltip') }}
    </h3>
    <USwitch
      v-model="options.legend"
      :label="t('panels.showLegend')"
      size="sm"
    />
    <template v-if="options.legend">
      <UFormField :label="t('panels.legendPlacement')">
        <USelect
          v-model="options.legendPlacement"
          :items="localizeChoices(['bottom', 'right'])"
          :placeholder="t('panels.bottom')"
          class="w-full"
        />
      </UFormField>
      <PanelNumberField
        v-if="options.legendPlacement === 'right'"
        v-model="options.legendWidth"
        :label="t('panels.legendWidth')"
        placeholder="240"
        :min="100"
        :max="600"
      />
      <UFormField :label="t('panels.legendDisplay')">
        <USelect
          v-model="options.legendMode"
          :items="localizeChoices(['list', 'table'])"
          :placeholder="t('panels.list')"
          class="w-full"
        />
      </UFormField>
      <UFormField
        v-if="options.legendMode === 'table'"
        :label="t('panels.legendCalculations')"
      >
        <USelect
          v-model="options.legendCalculations"
          :items="localizeChoices(['last', 'lastNotNull', 'mean', 'min', 'max', 'sum', 'count'])"
          multiple
          :placeholder="t('common.selectCalculations')"
          class="w-full"
        />
      </UFormField>
    </template>
    <UFormField
      v-if="type !== 'pie'"
      :label="t('panels.tooltipMode')"
    >
      <USelect
        v-model="options.tooltipMode"
        :items="[{ label: t('panels.nearestSeries'), value: 'single' }, { label: t('panels.allSeries'), value: 'multi' }]"
        :placeholder="t('panels.nearestSeries')"
        class="w-full"
      />
    </UFormField>
  </section>
  <section
    v-if="type !== 'pie'"
    class="space-y-space-md border-t border-default pt-space-lg"
  >
    <h3 class="text-sm font-semibold text-highlighted">
      {{ t('panels.graphAndAxes') }}
    </h3>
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
    <UFormField :label="t('panels.stacking')">
      <USelect
        v-model="options.stacking"
        :items="[{ label: t('panels.off'), value: 'none' }, { label: t('panels.normal'), value: 'normal' }]"
        :placeholder="t('panels.off')"
        class="w-full"
      />
    </UFormField>
    <UFormField :label="t('panels.leftAxisLabel')">
      <UInput
        v-model="options.axisLabel"
        :placeholder="t('panels.value')"
        class="w-full"
      />
    </UFormField>
    <UFormField :label="t('panels.rightAxisLabel')">
      <UInput
        v-model="options.rightAxisLabel"
        :placeholder="t('panels.secondaryValue')"
        class="w-full"
      />
    </UFormField>
  </section>
</template>
