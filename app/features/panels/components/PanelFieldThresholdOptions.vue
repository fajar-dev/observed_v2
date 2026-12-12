<script setup lang="ts">
import type { Panel, PanelOptions } from '#shared/domain/panel'
import { calculationItems } from '../utils/panel-options'
import { newThresholdSettings } from '~/features/queries/domain/threshold-settings'

const { t, localizeOptions } = useLocalization()
const props = defineProps<{
  options: PanelOptions
  type: Panel['type']
}>()
const field = defineModel<NonNullable<PanelOptions['fieldOptions']>[string]>({ required: true })

function reducer(value: string) {
  if (field.value.thresholdOverride) {
    field.value.thresholdOverride.reducer = calculationItems.find(
      item => item.value === value
    )?.value
  }
}

const chart = computed(() => ['line', 'area', 'bar'].includes(props.type))
const inherited = computed({
  get: () => !field.value.thresholdOverride,
  set: (value: boolean) => {
    field.value.thresholdOverride = value
      ? undefined
      : {
          ...newThresholdSettings(props.options),
          min: undefined,
          max: undefined
        }
  }
})
</script>

<template>
  <section class="space-y-space-md rounded-md border border-default p-space-md">
    <h4 class="text-sm font-medium">
      {{ t('panels.fieldThresholds') }}
    </h4>
    <div class="flex items-center gap-space-sm">
      <USwitch
        v-model="inherited"
        :label="t('panels.useDefaultThresholds')"
      /><FieldHelp :text="t('panels.fieldThresholdInheritance')" />
    </div>
    <UFormField
      v-if="field.thresholdOverride && !chart && type !== 'table'"
      :label="t('panels.calculation')"
    >
      <USelect
        :model-value="field.thresholdOverride.reducer"
        :items="[{ label: t('panels.inherit'), value: '@inherit' }, ...localizeOptions(calculationItems)]"
        :placeholder="t('panels.inherit')"
        class="w-full"
        @update:model-value="reducer"
      />
    </UFormField>
    <ThresholdOverrideEditor
      v-if="field.thresholdOverride"
      v-model="field.thresholdOverride"
      :chart="chart"
      :bar="type === 'bar'"
      :formatting="false"
      :range="false"
    />
  </section>
</template>
