<script setup lang="ts">
import type { Panel, PanelOptions } from '#shared/domain/panel'

const { t, localizeChoices } = useLocalization()

defineProps<{ type: Panel['type'] }>()
const options = defineModel<PanelOptions>({ required: true })
</script>

<template>
  <section
    v-if="type === 'stat'"
    class="space-y-space-md border-t border-default pt-space-lg"
  >
    <h3 class="text-sm font-semibold text-highlighted">
      {{ t('panels.metricDisplay') }}
    </h3>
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
    <UFormField :label="t('panels.sparkline')">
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
    class="space-y-space-md border-t border-default pt-space-lg"
  >
    <h3 class="text-sm font-semibold text-highlighted">
      {{ t('panels.tableDisplay') }}
    </h3>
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
