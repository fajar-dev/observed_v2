<script setup lang="ts">
import { ensurePanelFieldOptions } from '#shared/utils/panel-field-options'
import type { Panel, PanelOptions } from '#shared/domain/panel'

const { t, localizeChoices } = useLocalization()

const props = defineProps<{
  fields: string[]
  type: Panel['type']
}>()
const options = defineModel<PanelOptions>({ required: true })
const selected = ref('')
const field = computed(() =>
  selected.value
  && options.value.fieldOptions
  && Object.hasOwn(options.value.fieldOptions, selected.value)
    ? options.value.fieldOptions[selected.value]
    : undefined
)
watch(selected, (name) => {
  if (!name) {
    return
  }

  ensurePanelFieldOptions(options.value, name)
})
const ordered = computed(() => [...new Set([...(options.value.fieldOrder ?? []), ...props.fields])])

function move(name: string, offset: number) {
  const items = [...ordered.value]
  const index = items.indexOf(name)
  const target = index + offset

  if (target < 0 || target >= items.length) {
    return
  }

  ;[items[index], items[target]] = [items[target]!, items[index]!]
  options.value.fieldOrder = items
}

function reset() {
  function omit<T>(record: Record<string, T>) {
    return Object.fromEntries(Object.entries(record).filter(([name]) => name !== selected.value))
  }

  options.value.fieldOptions = omit(options.value.fieldOptions ?? {})
  options.value.renameFields = omit(options.value.renameFields)
  options.value.fieldUnits = omit(options.value.fieldUnits ?? {})
  options.value.rightAxisFields = options.value.rightAxisFields?.filter(
    name => name !== selected.value
  )
  selected.value = ''
}
</script>

<template>
  <div class="space-y-space-lg">
    <div class="grid gap-space-lg lg:grid-cols-pair">
      <UFormField :label="t('panels.hiddenFields')">
        <USelectMenu
          v-model="options.hiddenFields"
          :items="fields"
          multiple
          :placeholder="t('common.selectFieldsToHide')"
          class="w-full"
        />
      </UFormField>
      <UFormField
        v-if="['line', 'area', 'bar'].includes(type)"
        :label="t('panels.rightAxisFields')"
      >
        <USelectMenu
          v-model="options.rightAxisFields"
          :items="fields"
          multiple
          :placeholder="t('common.selectSecondaryAxisFields')"
          class="w-full"
        />
      </UFormField>
    </div>
    <UFormField :label="t('panels.fieldToCustomize')">
      <USelectMenu
        v-model="selected"
        :aria-label="t('panels.fieldToCustomize')"
        :items="fields"
        :placeholder="t('common.selectAField')"
        class="w-full"
      />
    </UFormField>
    <div
      v-if="field"
      class="space-y-space-lg rounded-md bg-muted p-space-lg"
    >
      <div class="flex items-center justify-between gap-space-md">
        <h3 class="truncate font-mono text-sm">
          {{ selected }}
        </h3>
        <UButton
          :label="t('panels.resetField')"
          size="sm"
          color="neutral"
          variant="ghost"
          @click="reset"
        />
      </div>
      <div class="grid gap-space-lg lg:grid-cols-pair">
        <UFormField :label="t('panels.renameColumn')">
          <UInput
            v-model="options.renameFields[selected]"
            :placeholder="selected"
            class="w-full"
          />
        </UFormField>
        <UFormField :label="t('panels.seriesDisplayName')">
          <UInput
            v-model="field.displayName"
            :placeholder="t('panels.useThePanelDisplayName')"
            class="w-full"
          />
        </UFormField>
        <UFormField :label="t('panels.fieldUnit')">
          <UInput
            v-model="field.unit"
            :placeholder="t('panels.inheritOrSuffixMm')"
            class="w-full"
          />
        </UFormField>
        <PanelNumberField
          v-model="field.decimals"
          :label="t('panels.fieldDecimals')"
          :placeholder="t('panels.inherit')"
          :min="0"
          :max="8"
          :step="1"
        />
        <PanelNumberField
          v-model="field.min"
          :label="t('panels.fieldMin')"
          :placeholder="t('panels.inherit')"
        />
        <PanelNumberField
          v-model="field.max"
          :label="t('panels.fieldMax')"
          :placeholder="t('panels.inherit')"
        />
        <UFormField :label="t('panels.fieldColor')">
          <div class="flex min-w-none flex-wrap items-center gap-space-sm">
            <ColorField
              :model-value="field.color ?? options.color"
              :label="t('panels.fieldColor')"
              @update:model-value="field.color = $event"
            />
            <UButton
              v-if="field.color"
              :label="t('panels.inherit')"
              size="sm"
              color="neutral"
              variant="ghost"
              @click="field.color = undefined"
            />
          </div>
        </UFormField>
        <template v-if="type === 'table'">
          <PanelNumberField
            v-model="field.width"
            :label="t('panels.columnWidth')"
            :placeholder="t('panels.auto')"
            :min="30"
            :max="3000"
          />
          <UFormField :label="t('panels.columnAlignment')">
            <USelect
              v-model="field.align"
              :items="localizeChoices(['auto', 'left', 'center', 'right'])"
              :placeholder="t('panels.inherit')"
              class="w-full"
            />
          </UFormField>
          <UFormField :label="t('panels.columnCellDisplay')">
            <USelect
              v-model="field.cellMode"
              :items="[{ label: t('panels.auto'), value: 'auto' }, { label: t('panels.coloredText'), value: 'color-text' }, { label: t('panels.coloredBackground'), value: 'color-background' }, { label: t('panels.gauge'), value: 'gauge' }]"
              :placeholder="t('panels.inherit')"
              class="w-full"
            />
          </UFormField>
        </template>
      </div>
      <USwitch
        :model-value="field.valueMappings !== undefined"
        :label="t('panels.overrideValueMappings')"
        size="sm"
        @update:model-value="field.valueMappings = $event ? [] : undefined"
      />
      <PanelValueMappings
        v-if="field.valueMappings !== undefined"
        v-model="field.valueMappings"
      />
      <div class="flex flex-wrap gap-space-lg">
        <USwitch
          v-model="field.hideViz"
          :label="t('panels.hideInVisualization')"
          size="sm"
        />
        <USwitch
          v-if="['line', 'area', 'bar', 'pie'].includes(type)"
          v-model="field.hideLegend"
          :label="t('panels.hideInLegend')"
          size="sm"
        />
        <USwitch
          v-if="['line', 'area', 'bar'].includes(type)"
          v-model="field.hideTooltip"
          :label="t('panels.hideInTooltip')"
          size="sm"
        />
      </div>
    </div>
    <section
      v-if="type === 'table' && fields.length"
      class="space-y-space-sm"
    >
      <h3 class="text-sm font-semibold text-highlighted">
        {{ t('panels.columnOrder') }}
      </h3>
      <div
        v-for="(name, index) in ordered"
        :key="name"
        class="flex items-center gap-space-sm"
      >
        <span
          class="min-w-none flex-fill truncate text-sm"
        >{{ options.renameFields[name] || name }}</span>
        <UButton
          icon="i-lucide-arrow-up"
          :aria-label="t('panels.moveFieldUp') + name"
          :disabled="index === 0"
          size="xs"
          color="neutral"
          variant="ghost"
          @click="move(name, -1)"
        />
        <UButton
          icon="i-lucide-arrow-down"
          :aria-label="t('panels.moveFieldDown') + name"
          :disabled="index === ordered.length - 1"
          size="xs"
          color="neutral"
          variant="ghost"
          @click="move(name, 1)"
        />
      </div>
    </section>
    <p
      v-if="!fields.length"
      class="text-sm text-muted"
    >
      {{ t('panels.runAQueryToDiscoverFieldsSavedFieldSettingsRemainAvailable') }}
    </p>
  </div>
</template>
