<script setup lang="ts">
import type { PanelOptions } from '#shared/domain/panel'

const { translate } = useLocalization()
const options = defineModel<PanelOptions>({ required: true })
const props = defineProps<{
  series: {
    label: string
    value: string
  }[]
}>()
const placement = useSensorMapPlacement()

function add() {
  options.value.sensorMarkers ??= []

  if (options.value.sensorMarkers.length >= 50) {
    return
  }

  const id = createUuid()
  options.value.sensorMarkers.push({
    id,
    series: props.series[0]?.value ?? '',
    label: props.series[0]?.label ?? 'Sensor ' + (options.value.sensorMarkers.length + 1),
    x: 50,
    y: 50,
    shape: 'circle'
  })
  placement?.select(id)
}
</script>

<template>
  <section class="space-y-space-md">
    <PanelImageOptions
      v-model="options"
      contain-only
    />
    <p class="text-xs text-muted">
      {{ translate('Select a sensor series and position its marker in percentages of the image. Coordinates stay correct when the panel is resized.') }}
    </p>
    <USwitch
      :model-value="options.markerLabels !== false"
      :label="translate('Show marker labels')"
      @update:model-value="options.markerLabels=$event"
    />
    <UAccordion
      :items="(options.sensorMarkers ?? []).map(item => ({ label: item.label, value: item.id, marker: item }))"
      type="multiple"
    >
      <template #body="{ item }">
        <div class="space-y-space-sm">
          <UFormField :label="translate('Marker label')">
            <UInput
              v-model="item.marker.label"
              class="w-full"
            />
          </UFormField>
          <UFormField :label="translate('Sensor series')">
            <USelect
              v-model="item.marker.series"
              :items="series"
              :placeholder="translate('Select a sensor series')"
              class="w-full"
            />
          </UFormField>
          <FormFieldGrid class="grid-cols-pair gap-space-sm">
            <PanelNumberField
              v-model="item.marker.x"
              :label="translate('Horizontal position (%)')"
              :min="0"
              :max="100"
            />
            <PanelNumberField
              v-model="item.marker.y"
              :label="translate('Vertical position (%)')"
              :min="0"
              :max="100"
            />
          </FormFieldGrid>
          <UFormField :label="translate('Marker shape')">
            <USelect
              v-model="item.marker.shape"
              :items="['circle', 'square', 'diamond', 'triangle'].map(value => ({ value, label: translate(value[0]!.toUpperCase()+value.slice(1)) }))"
              class="w-full"
            />
          </UFormField>
          <div class="grid grid-cols-pair items-stretch gap-space-sm">
            <UButton
              v-if="placement"
              :label="placement.active.value===item.marker.id ? translate('Cancel placement') : translate('Place on image')"
              icon="i-lucide-mouse-pointer-2"
              color="primary"
              variant="soft"
              size="sm"
              class="h-auto min-h-control-sm w-full"
              :ui="{ label: 'whitespace-normal overflow-visible text-clip' }"
              @click="placement.select(placement.active.value===item.marker.id ? null : item.marker.id)"
            />
            <UButton
              :label="translate('Remove marker')"
              color="error"
              variant="soft"
              size="sm"
              class="h-auto min-h-control-sm w-full"
              :ui="{ label: 'whitespace-normal overflow-visible text-clip' }"
              @click="options.sensorMarkers=options.sensorMarkers?.filter(marker => marker.id!==item.marker.id)"
            />
          </div>
        </div>
      </template>
    </UAccordion>
    <UButton
      :label="translate('Add sensor marker')"
      icon="i-lucide-map-pin-plus"
      color="primary"
      variant="soft"
      :disabled="(options.sensorMarkers?.length ?? 0)>=50"
      @click="add"
    />
  </section>
</template>
