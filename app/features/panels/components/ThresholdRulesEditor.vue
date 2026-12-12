<script setup lang="ts">
import type { ThresholdSettings } from '#shared/domain/threshold'
import { thresholdRuleBands } from '#shared/utils/threshold-rules'

const { t } = useLocalization()
const options = defineModel<ThresholdSettings>({ required: true })

function changeMode(mode: string) {
  if (mode === 'absolute' || mode === 'percentage') {
    options.value = {
      ...options.value,
      thresholdMode: mode
    }
  }
}

const comparisons = computed(() =>
  (['gte', 'gt', 'lte', 'lt'] as const).map(value => ({
    value,
    label: t('panels.comparison' + value.toUpperCase())
  }))
)
const bands = computed(() =>
  thresholdRuleBands(
    options.value.thresholds.filter(rule => Number.isFinite(rule.value)),
    options.value.color
  )
)

function bandLabel(band: (typeof bands.value)[number]) {
  const unit = options.value.thresholdMode === 'percentage' ? '%' : ''

  if (band.value !== undefined) {
    return '= ' + band.value + unit
  }

  return [
    band.gt !== undefined
      ? '> ' + band.gt + unit
      : band.gte !== undefined
        ? '≥ ' + band.gte + unit
        : '',
    band.lt !== undefined
      ? '< ' + band.lt + unit
      : band.lte !== undefined
        ? '≤ ' + band.lte + unit
        : ''
  ]
    .filter(Boolean)
    .join(' · ')
}

function move(index: number, offset: number) {
  if (index + offset < 0 || index + offset >= options.value.thresholds.length) {
    return
  }

  const rules = options.value.thresholds.map(rule => ({
    ...rule,
    operator: rule.operator ?? ('gte' as const)
  }))
  ;[rules[index], rules[index + offset]] = [rules[index + offset]!, rules[index]!]
  options.value = {
    ...options.value,
    thresholds: rules
  }
}

function add() {
  if (options.value.thresholds.length >= 10) {
    return
  }

  const highest = Math.max(
    ...options.value.thresholds.map(item => item.value).filter(Number.isFinite)
  )
  options.value.thresholds.push({
    value: Number.isFinite(highest) ? highest + 1 : 0,
    operator: 'gte',
    color: ['#eab308', '#ef4444', '#a855f7'][options.value.thresholds.length % 3]!
  })
}
</script>

<template>
  <section class="space-y-space-md">
    <UFormField :label="t('panels.thresholdMode')">
      <template #hint>
        <FieldHelp :text="t('panels.operatorThresholdHelp')" />
      </template>
      <USelect
        :content="{ position: 'item-aligned' }"
        :model-value="options.thresholdMode"
        :items="[{ label: t('panels.absoluteValue'), value: 'absolute' }, { label: t('panels.percentageOfRange'), value: 'percentage' }]"
        :placeholder="t('panels.absoluteValue')"
        class="w-full"
        @update:model-value="changeMode"
      />
    </UFormField>
    <div
      v-if="options.thresholdMode === 'percentage'"
      class="flex items-center gap-space-sm text-xs text-muted"
    >
      <span>{{ t('panels.percentageOfRange') }}</span><FieldHelp
        :text="t('panels.percentagesUseMinAndMaxSetTheRangeExplicitlyWhenYourValuesAre')"
      />
    </div>
    <div
      v-for="(threshold, index) in options.thresholds"
      :key="index"
      class="space-y-space-sm rounded-md bg-muted p-space-sm"
    >
      <UFormField :label="t('panels.thresholdComparison', { index: index + 1 })">
        <USelect
          :placeholder="t('common.selectFieldValue', { field: t('panels.thresholdComparison', { index: index + 1 }) })"
          :content="{ position: 'item-aligned' }"
          :model-value="threshold.operator ?? 'gte'"
          :items="comparisons"
          class="w-full"
          @update:model-value="threshold.operator = $event"
        />
      </UFormField>
      <PanelNumberField
        v-model="threshold.value"
        :label="t('panels.thresholdValue', { index: index + 1 })"
        :placeholder="t('panels.enterAStartingValue')"
        :help="t('panels.thresholdOperatorHelp')"
      />
      <div class="flex items-center justify-between gap-space-sm">
        <ColorField
          v-model="threshold.color"
          :label="t('panels.thresholdColor', { index: index + 1 })"
        />
        <UButton
          icon="i-lucide-arrow-up"
          :aria-label="t('panels.thresholdMoveUp', { index: index + 1 })"
          :disabled="index === 0"
          size="sm"
          color="neutral"
          variant="ghost"
          @click="move(index, -1)"
        />
        <UButton
          icon="i-lucide-arrow-down"
          :aria-label="t('panels.thresholdMoveDown', { index: index + 1 })"
          :disabled="index === options.thresholds.length - 1"
          size="sm"
          color="neutral"
          variant="ghost"
          @click="move(index, 1)"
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
    <div
      v-if="bands.length"
      class="space-y-space-xs"
      :aria-label="t('panels.effectiveColorRanges')"
    >
      <p class="text-xs font-medium">
        {{ t('panels.effectiveColorRanges') }}
      </p>
      <div
        v-for="(band, index) in bands"
        :key="index"
        class="flex items-center gap-space-sm text-xs"
      >
        <span
          class="size-icon-xs rounded-full border border-default"
          :style="{ backgroundColor: band.color }"
          aria-hidden="true"
        />
        <span>{{ bandLabel(band) || t('panels.allValues') }}</span>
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
  </section>
</template>
