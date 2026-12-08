<script setup lang="ts">
import { designPalettes } from '#shared/domain/design-catalog'

const { translate } = useLocalization()
const palette = defineModel<string[] | undefined>()
</script>

<template>
  <div
    class="grid grid-cols-pair gap-space-sm"
    :aria-label="translate('Color palettes')"
  >
    <UButton
      v-for="item in designPalettes"
      :key="item.id"
      color="neutral"
      variant="soft"
      class="h-auto min-w-none flex-col items-stretch gap-space-sm p-space-sm"
      :aria-label="translate(item.name)"
      :class="JSON.stringify(palette) === JSON.stringify(item.colors) ? 'ring ring-primary' : ''"
      :aria-pressed="JSON.stringify(palette) === JSON.stringify(item.colors)"
      @click="palette = [...item.colors]"
    >
      <span
        class="flex h-space-md overflow-hidden rounded-sm"
        aria-hidden="true"
      ><span
        v-for="color in item.colors"
        :key="color"
        class="flex-fill"
        :style="{ backgroundColor: color }"
      /></span>
      <span class="truncate text-left text-xs">{{ translate(item.name) }}</span>
    </UButton>
  </div>
</template>
