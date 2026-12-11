<script setup lang="ts">
import type { PanelOptions } from '#shared/domain/panel'
import { chartPalette } from '~/features/queries/domain/time-series'
import { ensurePanelFieldOptions } from '#shared/utils/panel-field-options'

const { t } = useLocalization()
const props = defineProps<{
  fields: string[]
  queryIndices?: number[]
}>()
const options = defineModel<PanelOptions>({ required: true })
const inherited = usePanelDesign(computed(() => options.value))
const custom = computed({
  get: () => !!options.value.palette,
  set: (value: boolean) => {
    options.value.palette = value ? [...(inherited.value.palette ?? chartPalette)] : undefined
  }
})
const queryColors = computed(
  () =>
    (props.queryIndices ?? []).length > 1 || Object.keys(options.value.queryColors ?? {}).length > 0
)

function queryColor(index: number, color?: string) {
  const values = { ...options.value.queryColors }

  if (color) {
    values[String(index)] = color
  } else {
    Reflect.deleteProperty(values, String(index))
  }

  options.value.queryColors = values
}
</script>

<template>
  <div class="space-y-space-md">
    <div class="space-y-space-sm">
      <div class="flex items-center gap-space-sm">
        <h3 class="text-sm font-medium">
          {{ t('panels.paletteSource') }}
        </h3>
        <PanelFieldHelp :text="t('panels.paletteInheritanceHelp')" />
      </div>
      <USwitch
        v-model="custom"
        :label="t('panels.usePanelPalette')"
        :description="t('panels.paletteInheritanceSummary')"
      />
    </div>
    <DesignPalettePicker
      v-if="custom"
      v-model="options.palette"
    />
    <div class="flex items-center gap-space-sm text-xs font-medium">
      <span>{{ t('panels.optionalColorOverrides') }}</span>
      <PanelFieldHelp :text="t('panels.paletteOverrideHelp')" />
    </div>
    <template v-if="queryColors">
      <div
        v-for="index in queryIndices"
        :key="index"
        class="space-y-space-xs"
      >
        <span class="block min-w-none break-words text-xs">{{ t('queries.queryName', { query: String.fromCharCode(65 + index) })
        }}<span v-if="options.queryAliases?.[String(index)]">
          · {{ options.queryAliases[String(index)] }}</span></span>
        <div class="flex shrink-none items-center gap-space-xs">
          <ColorField
            :model-value="options.queryColors?.[String(index)] ?? inherited.palette?.[index % (inherited.palette?.length || 1)] ?? chartPalette[index % chartPalette.length]!"
            :label="t('panels.queryColor', { query: String.fromCharCode(65 + index) })"
            :automatic="!options.queryColors?.[String(index)]"
            @update:model-value="queryColor(index, $event)"
          />
          <UButton
            v-if="options.queryColors?.[String(index)]"
            :label="t('panels.automatic')"
            size="xs"
            color="neutral"
            variant="ghost"
            @click="queryColor(index)"
          />
        </div>
      </div>
    </template>
    <UCollapsible class="space-y-space-md">
      <UButton
        :label="t('panels.sensorColorOverrides')"
        trailing-icon="i-lucide-chevron-down"
        color="neutral"
        variant="soft"
        block
      />
      <template #content>
        <p
          v-if="!fields.length"
          class="text-xs text-muted"
        >
          {{ t('panels.runForFields') }}
        </p>
        <div
          v-for="(field, index) in fields"
          :key="field"
          class="flex flex-wrap items-center justify-between gap-space-sm py-space-xs"
        >
          <span class="min-w-none break-words text-xs">{{ field }}</span>
          <div class="flex items-center gap-space-xs">
            <ColorField
              :model-value="options.fieldOptions?.[field]?.color ?? inherited.palette?.[index % (inherited.palette?.length || 1)] ?? chartPalette[index % chartPalette.length]!"
              :label="t('panels.sensorColor', { name: field })"
              :automatic="!options.fieldOptions?.[field]?.color"
              @update:model-value="ensurePanelFieldOptions(options, field).color = $event"
            />
            <UButton
              v-if="options.fieldOptions?.[field]?.color"
              :label="t('panels.automatic')"
              size="xs"
              color="neutral"
              variant="ghost"
              @click="options.fieldOptions![field]!.color = undefined"
            />
          </div>
        </div>
      </template>
    </UCollapsible>
  </div>
</template>
