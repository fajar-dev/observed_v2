<script setup lang="ts">
import { unitItems } from '~/features/panels/utils/panel-options'

const { t, localizeOptions } = useLocalization()

const value = defineModel<string | undefined>()
const props = defineProps<{
  label?: string
  optional?: boolean
}>()
const selection = computed({
  get: () =>
    value.value === undefined && props.optional
      ? '@inherit'
      : unitItems.some(item => item.value === value.value)
        ? value.value
        : '@custom',
  set: (unit: string) => {
    value.value = unit === '@inherit' ? undefined : unit === '@custom' ? 'suffix:' : unit
  }
})
const customUnit = computed({
  get: () => (value.value?.startsWith('suffix:') ? value.value.slice(7) : (value.value ?? '')),
  set: (input: string) => {
    value.value = /^(prefix:|currency:|suffix:)/.test(input) ? input : 'suffix:' + input
  }
})
</script>

<template>
  <UFormField :label="label ?? t('common.unit')">
    <template #hint>
      <FieldHelp :text="t('panels.unitLabelHelp')" />
    </template>
    <USelect
      v-model="selection"
      :items="[...(optional ? [{ label: t('panels.inherit'), value: '@inherit' }] : []), ...localizeOptions(unitItems)]"
      :placeholder="t('common.selectAUnit')"
      :aria-label="label ?? t('common.unit')"
      class="w-full"
    />
    <UFormField
      v-if="selection === '@custom'"
      class="mt-space-sm"
      :label="t('panels.customUnitLabel')"
    >
      <UInput
        v-model="customUnit"
        :placeholder="t('panels.customUnitExample')"
        class="w-full"
      />
    </UFormField>
  </UFormField>
</template>
