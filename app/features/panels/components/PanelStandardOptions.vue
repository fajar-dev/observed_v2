<script setup lang="ts">
import type { Panel, PanelOptions } from '#shared/domain/panel'
import {
  visualizationCapabilities,
  visualizationUsesRange
} from '../domain/visualization-capabilities'
import { calculationItems } from '~/features/panels/utils/panel-options'

const { t, localizeOptions } = useLocalization()

const props = defineProps<{ type: Panel['type'] }>()
const capabilities = computed(() => visualizationCapabilities(props.type))
const range = computed(
  () => !capabilities.value.axes && visualizationUsesRange(props.type, options.value)
)

const options = defineModel<PanelOptions>({ required: true })
</script>

<template>
  <section class="space-y-space-md">
    <PanelUnitField v-model="options.unit" />
    <FormFieldGrid
      v-if="range"
      class="grid-cols-pair gap-space-sm"
    >
      <PanelNumberField
        v-model="options.min"
        :label="t('panels.min')"
      />
      <PanelNumberField
        v-model="options.max"
        :label="t('panels.max')"
      />
    </FormFieldGrid>
    <PanelNumberField
      v-model="options.decimals"
      :label="t('panels.decimals')"
      :help="t('panels.decimalsHelp')"
      placeholder="2"
      :min="0"
      :max="8"
      :step="1"
    />
    <UFormField
      v-if="capabilities.calculation"
      :label="t('panels.calculation')"
    >
      <template #hint>
        <PanelFieldHelp :text="t('panels.calculationHelp')" />
      </template>
      <USelect
        v-model="options.reducer"
        :items="localizeOptions(calculationItems)"
        :placeholder="t('panels.latestValue')"
        class="w-full"
      />
    </UFormField>
  </section>
</template>
