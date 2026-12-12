<script setup lang="ts">
import type { Panel, PanelOptions } from '#shared/domain/panel'

const { t, translate, localizeChoices } = useLocalization()

defineProps<{
  type: Panel['type']
  hasHistory?: boolean
}>()
const options = defineModel<PanelOptions>({ required: true })
</script>

<template>
  <section
    v-if="type==='gauge' || type==='bargauge'"
    class="space-y-space-md"
  >
    <UFormField :label="translate('Gauge style')">
      <USelect
        v-if="type==='gauge'"
        v-model="options.gaugeStyle"
        :items="['arc', 'ring', 'segmented', 'dial'].map(value => ({ value, label: translate(value[0]!.toUpperCase()+value.slice(1)) }))"
        :placeholder="translate('Arc')"
        class="w-full"
      /><USelect
        v-else
        v-model="options.barGaugeStyle"
        :items="['solid', 'gradient', 'segments'].map(value => ({ value, label: translate(value[0]!.toUpperCase()+value.slice(1)) }))"
        :placeholder="translate('Solid')"
        class="w-full"
      />
    </UFormField>
    <UFormField
      v-if="type==='gauge'"
      :label="translate('Gauge thickness')"
    >
      <USelect
        v-model="options.gaugeThickness"
        :items="['thin', 'normal', 'bold'].map(value => ({ value, label: translate(value[0]!.toUpperCase()+value.slice(1)) }))"
        :placeholder="translate('Normal')"
        class="w-full"
      />
    </UFormField>
  </section>
  <section
    v-if="type === 'stat'"
    class="space-y-space-md"
  >
    <UFormField :label="translate('Metric layout')">
      <USelect
        v-model="options.statLayout"
        :items="['center', 'left', 'inline'].map(value => ({ value, label: translate(value[0]!.toUpperCase()+value.slice(1)) }))"
        :placeholder="translate('Center')"
        class="w-full"
      />
    </UFormField>
    <UFormField :label="t('panels.textMode')">
      <USelect
        v-model="options.statTextMode"
        :items="[{ label: t('panels.auto'), value: 'auto' }, { label: t('panels.value'), value: 'value' }, { label: t('panels.name'), value: 'name' }, { label: t('panels.valueAndName'), value: 'value_and_name' }, { label: t('panels.none'), value: 'none' }]"
        :placeholder="t('panels.auto')"
        class="w-full"
      />
    </UFormField>
    <UFormField :label="t('panels.colorDisplay')">
      <USelect
        v-model="options.statColorMode"
        :items="[{ label: t('panels.value'), value: 'value' }, { label: t('panels.background'), value: 'background' }, { label: t('panels.none'), value: 'none' }]"
        :placeholder="t('panels.value')"
        class="w-full"
      />
    </UFormField>
    <UFormField
      v-if="hasHistory !== false || options.statGraphMode === 'area'"
      :label="t('panels.sparkline')"
    >
      <template #hint>
        <FieldHelp :text="t('panels.sparklineHelp')" />
      </template>
      <USelect
        v-model="options.statGraphMode"
        :items="[{ label: t('panels.off'), value: 'none' }, { label: t('panels.area'), value: 'area' }]"
        :placeholder="t('panels.off')"
        class="w-full"
      />
    </UFormField>
  </section>
  <section
    v-if="type === 'table'"
    class="space-y-space-md"
  >
    <USwitch
      v-model="options.tableStriped"
      :label="translate('Striped rows')"
    />
    <USwitch
      :model-value="options.tableShowHeader !== false"
      :label="t('panels.showTableHeader')"
      size="sm"
      @update:model-value="options.tableShowHeader = $event"
    />
    <UFormField :label="t('panels.cellHeight')">
      <USelect
        v-model="options.tableCellHeight"
        :items="[{ label: t('panels.compact'), value: 'sm' }, { label: t('panels.comfortable'), value: 'md' }, { label: t('panels.spacious'), value: 'lg' }]"
        :placeholder="t('panels.compact')"
        class="w-full"
      />
    </UFormField>
    <UFormField :label="t('panels.textAlignment')">
      <USelect
        v-model="options.tableAlign"
        :items="localizeChoices(['auto', 'left', 'center', 'right'])"
        :placeholder="t('panels.auto')"
        class="w-full"
      />
    </UFormField>
    <UFormField :label="t('panels.cellDisplay')">
      <USelect
        v-model="options.tableCellMode"
        :items="[{ label: t('panels.auto'), value: 'auto' }, { label: t('panels.coloredText'), value: 'color-text' }, { label: t('panels.coloredBackground'), value: 'color-background' }, { label: t('panels.gauge'), value: 'gauge' }]"
        :placeholder="t('panels.auto')"
        class="w-full"
      />
    </UFormField>
  </section>
</template>
