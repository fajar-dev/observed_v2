<script setup lang="ts">
import type { PanelOptions } from '#shared/domain/panel'
import { chartPalette } from '~/features/queries/domain/time-series'
import { ensurePanelFieldOptions } from '#shared/utils/panel-field-options'

const { t } = useLocalization()
defineProps<{ fields: string[] }>()
const options = defineModel<PanelOptions>({ required: true })
</script>

<template>
  <div class="space-y-space-md">
    <p class="text-xs text-muted">
      {{ t('panels.sensorColorsHelp') }}
    </p>
    <div
      v-for="(field, index) in fields"
      :key="field"
      class="flex flex-wrap items-center justify-between gap-space-sm"
    >
      <span class="min-w-none break-words text-xs">{{ field }}</span>
      <div class="flex items-center gap-space-xs">
        <ColorField
          :model-value="options.fieldOptions?.[field]?.color ?? options.palette?.[index % options.palette.length] ?? chartPalette[index % chartPalette.length]!"
          :label="t('panels.sensorColor', { name: field })"
          @update:model-value="ensurePanelFieldOptions(options, field).color = $event"
        />
        <UButton
          v-if="options.fieldOptions?.[field]?.color"
          :label="t('panels.automatic')"
          size="xs"
          color="neutral"
          variant="ghost"
          @click="options.fieldOptions![field]!.color = undefined"
        />
      </div>
    </div>
  </div>
</template>
