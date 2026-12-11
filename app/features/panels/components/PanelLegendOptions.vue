<script setup lang="ts">
import type { PanelOptions } from '#shared/domain/panel'

const { t, localizeChoices } = useLocalization()
defineProps<{ allowComparison?: boolean }>()
const options = defineModel<PanelOptions>({ required: true })
</script>

<template>
  <section class="space-y-space-md">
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
      v-if="allowComparison !== false"
      :label="t('panels.tooltipMode')"
    >
      <template #hint>
        <PanelFieldHelp :text="t('panels.tooltipModeHelp')" />
      </template>
      <USelect
        v-model="options.tooltipMode"
        :items="[{ label: t('panels.nearestSeries'), value: 'single' }, { label: t('panels.allSeries'), value: 'multi' }]"
        :placeholder="t('panels.nearestSeries')"
        class="w-full"
      />
    </UFormField>
  </section>
</template>
