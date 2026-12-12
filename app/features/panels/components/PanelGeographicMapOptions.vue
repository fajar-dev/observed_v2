<script setup lang="ts">
import type { PanelOptions } from '#shared/domain/panel'
import { defaultMapViewport, openStreetMapTiles } from '#shared/domain/sensor-map'
import type { MapViewport } from '#shared/domain/sensor-map'

const options = defineModel<PanelOptions>({ required: true })
const { t, translate } = useLocalization()
const placement = useSensorMapPlacement()
const viewport = computed(() => options.value.mapViewport ?? defaultMapViewport)

function coordinate(key: keyof MapViewport) {
  return computed({
    get: () => viewport.value[key],
    set: (value: number | undefined) => {
      if (value !== undefined) {
        options.value.mapViewport = {
          ...viewport.value,
          [key]: value
        }
      }
    }
  })
}

const latitude = coordinate('latitude')
const longitude = coordinate('longitude')
const zoom = coordinate('zoom')
</script>

<template>
  <section class="space-y-space-md">
    <p class="text-xs text-muted">
      {{ translate('Pan and zoom the preview, then save its view. Place sensor markers using verified geographic coordinates.') }}
    </p>
    <FormFieldGrid class="grid-cols-pair gap-space-sm">
      <PanelNumberField
        v-model="latitude"
        :label="translate('Map center latitude')"
        :min="-85"
        :max="85"
      />
      <PanelNumberField
        v-model="longitude"
        :label="translate('Map center longitude')"
        :min="-180"
        :max="180"
      />
    </FormFieldGrid>
    <PanelNumberField
      v-model="zoom"
      :label="translate('Initial zoom')"
      :min="2"
      :max="19"
      :step="1"
    />
    <UButton
      v-if="placement"
      :label="translate('Use current map view')"
      color="neutral"
      variant="soft"
      size="sm"
      :disabled="!placement.viewport.value"
      @click="options.mapViewport = placement.viewport.value ? { ...placement.viewport.value } : undefined"
    />
    <UAccordion :items="[{ label: translate('Tile server'), value: 'tiles' }]">
      <template #body>
        <div class="space-y-space-md">
          <UFormField :label="translate('Tile URL')">
            <template #hint>
              <FieldHelp
                :text="translate('Keep the zoom, column and row placeholders from the example URL. Leave empty for OpenStreetMap; use your own OSM tile server for offline installations.')"
              />
            </template>
            <UInput
              :model-value="options.mapTileUrl ?? ''"
              :placeholder="openStreetMapTiles"
              class="w-full"
              @update:model-value="options.mapTileUrl = String($event).trim() || undefined"
            />
          </UFormField>
          <UFormField :label="translate('Additional attribution')">
            <template #hint>
              <FieldHelp
                :text="translate('Plain-text credit required by your tile provider. OpenStreetMap attribution is always displayed.')"
              />
            </template>
            <UInput
              v-model="options.mapTileCredit"
              :placeholder="t('common.enterFieldValue', { field: translate('Additional attribution') })"
              class="w-full"
            />
          </UFormField>
        </div>
      </template>
    </UAccordion>
  </section>
</template>
