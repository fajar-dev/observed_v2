<script setup lang="ts">
import type { PanelOptions } from '#shared/domain/panel'
import { calculationItems } from '~/features/panels/utils/panel-options'

const { t, localizeOptions } = useLocalization()

const options = defineModel<PanelOptions>({ required: true })
</script>

<template>
  <section class="space-y-space-md border-t border-default pt-space-lg">
    <h3 class="text-sm font-semibold text-highlighted">
      {{ t('panels.standardOptions') }}
    </h3>
    <PanelUnitField v-model="options.unit" />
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
    <PanelNumberField
      v-model="options.decimals"
      :label="t('panels.decimals')"
      placeholder="2"
      :min="0"
      :max="8"
      :step="1"
    />
    <UFormField :label="t('panels.calculation')">
      <USelect
        v-model="options.reducer"
        :items="localizeOptions(calculationItems)"
        :placeholder="t('panels.latestValue')"
        class="w-full"
      />
    </UFormField>
    <UFormField :label="t('panels.displayName')">
      <UInput
        v-model="options.displayName"
        placeholder="Auto or ${__field.name}"
        class="w-full"
      />
    </UFormField>
  </section>
</template>
