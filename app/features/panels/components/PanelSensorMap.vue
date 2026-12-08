<script setup lang="ts">
import type { PanelOptions } from '#shared/domain/panel'
import type { QueryResponse } from '#shared/domain/query'
import { sensorMapMode } from '#shared/domain/sensor-map'

defineProps<{
  options: PanelOptions
  results: QueryResponse[]
}>()
</script>

<template>
  <LazyPanelGeographicMap
    v-if="sensorMapMode(options) === 'openstreetmap'"
    :options="options"
    :results="results"
  />
  <PanelImageSensorMap
    v-else
    :options="options"
    :results="results"
  />
</template>
