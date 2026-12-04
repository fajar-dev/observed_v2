<script setup lang="ts">
import type { PanelOptions } from '#shared/domain/panel'
import { chartPalette } from '~/features/queries/domain/time-series'

const { t } = useLocalization()

const options = defineModel<PanelOptions>({ required: true })

function add() {
  if (!options.value.palette) {
    options.value.palette = [...chartPalette]

    return
  }

  if (options.value.palette.length < 30) {
    options.value.palette.push('#356f9f')
  }
}
</script>

<template>
  <div class="space-y-space-sm">
    <div
      v-for="(_color, index) in options.palette ?? []"
      :key="index"
      class="flex items-center justify-between gap-space-sm"
    >
      <ColorField
        :model-value="options.palette![index]!"
        :label="t('panels.paletteColor') + (index + 1)"
        @update:model-value="options.palette![index] = $event"
      />
      <UButton
        icon="i-lucide-x"
        :aria-label="t('panels.removePaletteColor') + (index + 1)"
        color="neutral"
        variant="ghost"
        size="sm"
        :disabled="options.palette?.length === 1"
        @click="options.palette?.splice(index, 1)"
      />
    </div>
    <div class="flex min-w-none flex-wrap items-center gap-space-sm">
      <UButton
        :label="options.palette ? t('panels.addPaletteColor') : t('panels.customizePalette')"
        size="sm"
        color="neutral"
        variant="ghost"
        :disabled="(options.palette?.length ?? 0) >= 30"
        @click="add"
      />
      <UButton
        v-if="options.palette"
        :label="t('panels.resetPalette')"
        size="sm"
        color="neutral"
        variant="ghost"
        @click="options.palette = undefined"
      />
    </div>
  </div>
</template>
