<script setup lang="ts">
import type { SensorMarker } from '#shared/domain/dashboard-design'
import type { PanelOptions } from '#shared/domain/panel'
import { newThresholdSettings } from '~/features/queries/domain/threshold-settings'

const { t } = useLocalization()
const props = defineProps<{ options: PanelOptions }>()
const marker = defineModel<SensorMarker>({ required: true })
const inherited = computed({
  get: () => !marker.value.thresholdOverride,
  set: (value: boolean) => {
    marker.value.thresholdOverride = value ? undefined : newThresholdSettings(props.options)
  }
})
</script>

<template>
  <section class="space-y-space-md rounded-md border border-default p-space-md">
    <h4 class="text-sm font-medium">
      {{ t('panels.markerThresholds') }}
    </h4>
    <div class="flex items-center gap-space-sm">
      <USwitch
        v-model="inherited"
        :label="t('panels.useDefaultThresholds')"
      /><FieldHelp :text="t('panels.markerThresholdInheritance')" />
    </div>
    <ThresholdOverrideEditor
      v-if="marker.thresholdOverride"
      v-model="marker.thresholdOverride"
    />
  </section>
</template>
