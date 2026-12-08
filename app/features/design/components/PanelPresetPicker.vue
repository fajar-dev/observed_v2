<script setup lang="ts">
import { panelPresets, applyPanelPreset } from '#shared/domain/design-catalog'
import type { Panel } from '#shared/domain/panel'

const { translate } = useLocalization()
const panel = defineModel<Panel>({ required: true })
const selected = ref('')
const presets = computed(() => panelPresets.filter(item => item.type === panel.value.type))
</script>

<template>
  <section
    :aria-label="translate('Browse styles')"
    class="space-y-space-md"
  >
    <h3 class="text-sm font-semibold text-highlighted">
      {{ translate('Browse styles') }}
    </h3>
    <div
      class="grid max-h-placeholder grid-cols-pair gap-space-sm overflow-y-auto overscroll-contain p-space-xxs"
    >
      <UButton
        v-for="item in presets"
        :key="item.id"
        :data-preset="item.id"
        :aria-pressed="selected === item.id && panel.type === item.type"
        :class="selected === item.id && panel.type === item.type ? 'ring ring-primary' : ''"
        color="neutral"
        variant="soft"
        class="h-auto min-w-none flex-col items-stretch gap-space-sm p-space-sm"
        @click="panel = applyPanelPreset(panel, item); selected = item.id"
      >
        <PanelPresetThumbnail :preset="item" />
        <span class="text-left text-xs font-medium">{{ translate(item.name) }}</span>
      </UButton>
    </div>
  </section>
</template>
