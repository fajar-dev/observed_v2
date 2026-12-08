<script setup lang="ts">
import { calculationItems } from '../utils/panel-options'
import type { PanelOptions } from '#shared/domain/panel'

const { t, localizeOptions } = useLocalization()

defineProps<{
  allowPalette?: boolean
  fields?: string[]
  showCalculation?: boolean
}>()
const options = defineModel<PanelOptions>({ required: true })

function changeMode(mode: string) {
  if (mode !== 'palette' && mode !== 'fixed' && mode !== 'thresholds') {
    return
  }

  options.value.colorMode = mode
  options.value.fieldOptions = Object.fromEntries(
    Object.entries(options.value.fieldOptions ?? {}).map(([name, settings]) => {
      const rest = { ...settings }
      delete rest.color

      return [name, rest]
    })
  )
}

function add() {
  if (options.value.thresholds.length >= 10) {
    return
  }

  const highest = Math.max(0, ...options.value.thresholds.map(item => item.value))
  options.value.thresholds.push({
    value: options.value.thresholds.length ? highest + 1 : 0,
    color: '#f2495c'
  })
}
</script>

<template>
  <section class="space-y-space-md">
    <UFormField :label="t('panels.colorMode')">
      <USelect
        :model-value="options.colorMode"
        :items="[...(allowPalette ? [{ label: t('panels.palette'), value: 'palette' }] : []), { label: t('panels.fixedColor'), value: 'fixed' }, { label: t('panels.byThresholds'), value: 'thresholds' }]"
        :placeholder="t('panels.automatic')"
        class="w-full"
        @update:model-value="changeMode"
      />
    </UFormField>
    <UFormField
      v-if="options.colorMode !== 'palette'"
      :label="options.colorMode === 'thresholds' ? t('panels.baseColor') : t('panels.seriesColor')"
    >
      <ColorField
        v-model="options.color"
        :label="t('panels.baseColor')"
      />
    </UFormField>
    <template v-if="options.colorMode === 'palette'">
      <PanelPaletteOptions
        v-model="options"
        :fields="fields ?? []"
      />
    </template>
    <template v-if="options.colorMode === 'thresholds'">
      <UFormField
        v-if="showCalculation"
        :label="t('panels.calculation')"
      >
        <USelect
          v-model="options.reducer"
          :items="localizeOptions(calculationItems)"
          class="w-full"
        />
      </UFormField>
      <UFormField :label="t('panels.thresholdMode')">
        <USelect
          v-model="options.thresholdMode"
          :items="[{ label: t('panels.absoluteValue'), value: 'absolute' }, { label: t('panels.percentageOfRange'), value: 'percentage' }]"
          :placeholder="t('panels.absoluteValue')"
          class="w-full"
        />
      </UFormField>
      <p class="text-xs text-muted">
        {{ t('panels.theBaseColorAppliesBelowTheFirstThresholdEachThresholdAppliesAtOr') }}
      </p>
      <p
        v-if="options.thresholdMode === 'percentage'"
        class="text-xs text-muted"
      >
        {{ t('panels.percentagesUseMinAndMaxSetTheRangeExplicitlyWhenYourValuesAre') }}
      </p>
      <div
        v-for="(threshold, index) in options.thresholds"
        :key="index"
        class="space-y-space-sm rounded-md bg-muted p-space-sm"
      >
        <PanelNumberField
          v-model="threshold.value"
          :label="t('panels.thresholdValue', { index: index + 1 })"
          :placeholder="t('panels.enterAStartingValue')"
        />
        <div class="flex items-center justify-between gap-space-sm">
          <ColorField
            v-model="threshold.color"
            :label="t('panels.thresholdColor', { index: index + 1 })"
          />
          <UButton
            size="sm"
            icon="i-lucide-x"
            :aria-label="t('panels.removeThreshold') + (index + 1)"
            color="neutral"
            variant="ghost"
            @click="options.thresholds.splice(index, 1)"
          />
        </div>
      </div>
      <UButton
        size="sm"
        :label="t('panels.addThreshold')"
        icon="i-lucide-plus"
        color="neutral"
        variant="soft"
        :disabled="options.thresholds.length >= 10"
        @click="add"
      />
    </template>
  </section>
</template>
