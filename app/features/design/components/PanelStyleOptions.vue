<script setup lang="ts">
import type { Panel } from '#shared/domain/panel'

const { translate } = useLocalization()
const panel = defineModel<Panel>({ required: true })
panel.value.options!.surface ??= {}
const inherited = usePanelDesign(computed(() => panel.value.options!))

function palette(colors: string[] | undefined) {
  if (!colors) {
    return
  }

  const options = panel.value.options!
  options.palette = colors
  options.color = colors[0]!

  if (['line', 'area', 'bar'].includes(panel.value.type)) {
    options.colorMode = 'palette'
  }

  options.thresholds = options.thresholds.map((threshold, index) => ({
    ...threshold,
    color: colors[(index + 1) % colors.length]!
  }))
  options.fieldOptions = Object.fromEntries(
    Object.entries(options.fieldOptions ?? {}).map(([key, value]) => {
      const { color: _color, ...rest } = value

      return [key, rest]
    })
  )
}
</script>

<template>
  <div class="space-y-space-lg">
    <PanelPresetPicker v-model="panel" />
    <UAccordion
      :items="[{ label: translate('Card and background'), value: 'surface', slot: 'surface' }, { label: translate('Color palettes'), value: 'palette', slot: 'palette' }]"
      type="multiple"
    >
      <template #surface-body>
        <SurfaceOptions
          v-model="panel.options!.surface!"
          :inherited="inherited.surface"
        />
      </template>
      <template #palette-body>
        <DesignPalettePicker
          :model-value="panel.options!.palette"
          @update:model-value="palette"
        />
      </template>
    </UAccordion>
  </div>
</template>
