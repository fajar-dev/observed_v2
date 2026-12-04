<script setup lang="ts">
import { unitItems } from '~/features/panels/utils/panel-options'

const { t, localizeOptions } = useLocalization()

const value = defineModel<string>({ required: true })
defineProps<{ label?: string }>()
const selection = computed({
  get: () => (unitItems.some(item => item.value === value.value) ? value.value : '@custom'),
  set: (unit: string) => {
    value.value = unit === '@custom' ? 'suffix:' : unit
  }
})
</script>

<template>
  <div class="space-y-space-sm">
    <UFormField :label="label ?? t('common.unit')">
      <USelect
        v-model="selection"
        :items="localizeOptions(unitItems)"
        :placeholder="t('common.selectAUnit')"
        :aria-label="label ?? t('common.unit')"
        class="w-full"
      />
    </UFormField>
    <UFormField
      v-if="selection === '@custom'"
      :label="t('panels.customUnitFormat')"
    >
      <UInput
        v-model="value"
        :placeholder="t('panels.suffixMmPrefixOrCurrencyUsd')"
        class="w-full"
      />
    </UFormField>
  </div>
</template>
