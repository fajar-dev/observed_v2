<script setup lang="ts">
import { useResizeObserver, refDebounced } from '@vueuse/core'
import type { Map as LeafletMap, LeafletMouseEvent, Marker, DragEndEvent } from 'leaflet'
import type { PanelOptions } from '#shared/domain/panel'
import type { QueryResponse } from '#shared/domain/query'
import {
  defaultMapViewport,
  mapCoordinate,
  mapAttribution,
  mapTileUrlSchema,
  openStreetMapTiles
} from '#shared/domain/sensor-map'

const props = defineProps<{
  options: PanelOptions
  results: QueryResponse[]
}>()
const { translate } = useLocalization()
const placement = useSensorMapPlacement()
const readings = useSensorMapReadings(
  () => props.options,
  () => props.results
)
const markers = computed(() =>
  readings.value.filter(marker => marker.latitude !== undefined && marker.longitude !== undefined)
)
const viewport = computed(() => props.options.mapViewport ?? defaultMapViewport)
const center = computed<[number, number]>(() => [viewport.value.latitude, viewport.value.longitude])
const mapOptions = {
  scrollWheelZoom: false,
  zoomControl: false
}
const markerOptions = { keyboard: false }
const iconOrigin: [number, number] = [0, 0]
const frame = useTemplateRef<HTMLDivElement>('frame')
const map = shallowRef<LeafletMap>()
const failed = ref(false)
const attribution = computed(() => mapAttribution(props.options.mapTileCredit))
const tileUrl = refDebounced(
  computed(() => {
    const parsed = mapTileUrlSchema.safeParse(props.options.mapTileUrl || openStreetMapTiles)

    return parsed.success ? parsed.data : undefined
  }),
  400
)

function saveView() {
  if (!placement || !map.value) {
    return
  }

  const center = map.value.getCenter()
  placement.viewport.value = {
    ...mapCoordinate(center.lat, center.lng),
    zoom: Math.max(2, Math.min(19, Math.round(map.value.getZoom())))
  }
}

function ready(value: LeafletMap) {
  map.value = value
  value.invalidateSize({ animate: false })
  saveView()
}

function place(event: LeafletMouseEvent) {
  if (placement?.active.value) {
    placement.placeGeographic(event.latlng.lat, event.latlng.lng)
  }
}

function moveMarker(event: DragEndEvent, id: string) {
  const point = (event.target as Marker).getLatLng()
  placement?.placeGeographic(point.lat, point.lng, id)
}

function fit() {
  if (!markers.value.length) {
    return
  }

  map.value?.invalidateSize({ animate: false })
  map.value?.fitBounds(
    markers.value.map(marker => [marker.latitude!, marker.longitude!] as [number, number]),
    {
      padding: [24, 24],
      maxZoom: 17,
      animate: false
    }
  )
}

watch(
  () => JSON.stringify(viewport.value),
  () => {
    map.value?.setView([viewport.value.latitude, viewport.value.longitude], viewport.value.zoom, {
      animate: false
    })
  }
)
watch(
  () => props.options.mapTileUrl,
  () => {
    failed.value = false
  }
)
useResizeObserver(frame, () => {
  map.value?.invalidateSize({ animate: false })
})
onBeforeUnmount(() => {
  if (placement) {
    placement.viewport.value = undefined
  }
})
</script>

<template>
  <div
    ref="frame"
    class="relative isolate h-full min-h-compact w-full overflow-hidden rounded-sm bg-muted"
    data-sensor-geographic-map
    @pointerdown.stop
    @mousedown.stop
    @touchstart.stop
  >
    <LMap
      :center="center"
      :zoom="viewport.zoom"
      :min-zoom="2"
      :max-zoom="19"
      :use-global-leaflet="false"
      :options="mapOptions"
      class="h-full w-full"
      @ready="ready"
      @click="place"
      @moveend="saveView"
      @zoomend="saveView"
    >
      <LControlZoom
        position="bottomright"
        :zoom-in-title="translate('Zoom in')"
        :zoom-out-title="translate('Zoom out')"
      />
      <LTileLayer
        v-if="tileUrl"
        :url="tileUrl"
        :max-zoom="19"
        :attribution="attribution"
        @tileerror="failed = true"
        @tileload="failed = false"
      />
      <LMarker
        v-for="marker in markers"
        :key="marker.id"
        :lat-lng="[marker.latitude!, marker.longitude!]"
        :draggable="!!placement"
        :options="markerOptions"
        @dragend="moveMarker($event, marker.id)"
      >
        <LIcon
          :icon-size="iconOrigin"
          :icon-anchor="iconOrigin"
          class-name="sensor-map-marker"
        >
          <button
            type="button"
            class="flex w-max max-w-summary -translate-x-1/2 -translate-y-1/2 items-center gap-space-xs rounded-lg bg-default px-space-sm py-space-xs text-xs font-semibold text-highlighted shadow-popover ring ring-muted"
            :aria-label="marker.label + ': ' + marker.text"
            :title="marker.label + ': ' + marker.text"
          >
            <span
              class="size-icon-sm shrink-none"
              :class="marker.shape === 'square' ? 'rounded-sm' : marker.shape === 'diamond' ? 'rotate-45 rounded-sm' : marker.shape === 'triangle' ? '' : 'rounded-full'"
              :style="{ backgroundColor: marker.color, clipPath: marker.shape === 'triangle' ? 'polygon(50% 0,100% 100%,0 100%)' : undefined }"
            />
            <span
              v-if="options.markerLabels !== false"
              class="truncate"
            >{{ marker.label }} <span class="font-mono">{{ marker.text }}</span></span>
          </button>
        </LIcon>
      </LMarker>
      <LControl position="topleft">
        <div
          class="flex max-w-summary flex-col items-start gap-space-xs rounded-md bg-default p-space-sm text-xs text-highlighted shadow-card"
          @click.stop
          @dblclick.stop
          @pointerdown.stop
        >
          <p
            v-if="placement?.active.value"
            role="status"
          >
            {{ translate('Click the map to place the selected marker') }}
          </p>
          <p
            v-if="failed || !tileUrl"
            role="status"
            class="text-warning"
          >
            {{ tileUrl ? translate('Map tiles are unavailable. Check your connection or tile server.') : translate('Enter an HTTP/HTTPS tile URL with zoom, column and row placeholders, without credentials.') }}
          </p>
          <UButton
            v-if="markers.length"
            size="xs"
            color="neutral"
            variant="ghost"
            :label="translate('Fit sensor markers')"
            @click="fit"
          />
          <span
            v-if="!markers.length && !placement?.active.value"
          >{{ translate('Add markers using their geographic coordinates.') }}</span>
        </div>
      </LControl>
    </LMap>
  </div>
</template>
