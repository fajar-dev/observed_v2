<script setup lang="ts">
import type { Panel, PanelOptions } from '#shared/domain/panel'

const { t } = useLocalization()
defineProps<{ type: Panel['type'] }>()
const options = defineModel<PanelOptions>({ required: true })
</script>

<template>
  <section class="space-y-space-md">
    <div class="grid grid-cols-pair gap-space-sm">
      <PanelNumberField
        v-model="options.min"
        :label="t('panels.min')"
      />
      <PanelNumberField
        v-model="options.max"
        :label="t('panels.max')"
      />
    </div>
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
    <UFormField
      v-if="options.rightAxisFields?.length"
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
