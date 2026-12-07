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
  <div class="space-y-space-sm">
    <UFormField :label="label ?? t('common.unit')">
      <USelect
        v-model="selection"
        :items="[...(optional ? [{ label: t('panels.inherit'), value: '@inherit' }] : []), ...localizeOptions(unitItems)]"
        :placeholder="t('common.selectAUnit')"
        :aria-label="label ?? t('common.unit')"
        class="w-full"
      />
    </UFormField>
    <UFormField
      v-if="selection === '@custom'"
      :label="t('panels.customUnitLabel')"
    >
      <UInput
        v-model="customUnit"
        :placeholder="t('panels.customUnitExample')"
        class="w-full"
      />
    </UFormField>
  </div>
</template>
