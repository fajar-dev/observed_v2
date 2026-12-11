<script setup lang="ts">
import type { Panel } from '#shared/domain/panel'

const { translate } = useLocalization()
const panel = defineModel<Panel>({ required: true })
panel.value.options!.surface ??= {}
const inherited = usePanelDesign(computed(() => panel.value.options!))
</script>

<template>
  <div class="space-y-space-lg">
    <PanelPresetPicker v-model="panel" />
    <UAccordion
      :items="[{ label: translate('Card and background'), value: 'surface', slot: 'surface' }]"
      type="multiple"
    >
      <template #surface-body>
        <SurfaceOptions
          v-model="panel.options!.surface!"
          :inherited="inherited.surface"
        />
      </template>
    </UAccordion>
  </div>
</template>
