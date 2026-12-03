<script setup lang="ts">
import { ensurePanelFieldOptions } from '#shared/utils/panel-field-options'
import type { Panel, PanelOptions } from '#shared/domain/panel'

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
      <UFormField label="Hidden fields">
        <USelectMenu
          v-model="options.hiddenFields"
          :items="fields"
          multiple
          placeholder="Select fields to hide"
          class="w-full"
        />
      </UFormField>
      <UFormField
        v-if="['line', 'area', 'bar'].includes(type)"
        label="Right axis fields"
      >
        <USelectMenu
          v-model="options.rightAxisFields"
          :items="fields"
          multiple
          placeholder="Select secondary-axis fields"
          class="w-full"
        />
      </UFormField>
    </div>
    <UFormField label="Field to customize">
      <USelectMenu
        v-model="selected"
        aria-label="Field to customize"
        :items="fields"
        placeholder="Select a field"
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
          label="Reset field"
          size="sm"
          color="neutral"
          variant="ghost"
          @click="reset"
        />
      </div>
      <div class="grid gap-space-lg lg:grid-cols-pair">
        <UFormField label="Rename column">
          <UInput
            v-model="options.renameFields[selected]"
            :placeholder="selected"
            class="w-full"
          />
        </UFormField>
        <UFormField label="Series display name">
          <UInput
            v-model="field.displayName"
            placeholder="Use the panel display name"
            class="w-full"
          />
        </UFormField>
        <UFormField label="Field unit">
          <UInput
            v-model="field.unit"
            placeholder="Inherit, or suffix:mm"
            class="w-full"
          />
        </UFormField>
        <PanelNumberField
          v-model="field.decimals"
          label="Field decimals"
          placeholder="Inherit"
          :min="0"
          :max="8"
          :step="1"
        />
        <PanelNumberField
          v-model="field.min"
          label="Field min"
          placeholder="Inherit"
        />
        <PanelNumberField
          v-model="field.max"
          label="Field max"
          placeholder="Inherit"
        />
        <UFormField label="Field color">
          <div class="flex min-w-none flex-wrap items-center gap-space-sm">
            <ColorField
              :model-value="field.color ?? options.color"
              label="Field color"
              @update:model-value="field.color = $event"
            />
            <UButton
              v-if="field.color"
              label="Inherit"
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
            label="Column width"
            placeholder="Auto"
            :min="30"
            :max="3000"
          />
          <UFormField label="Column alignment">
            <USelect
              v-model="field.align"
              :items="['auto', 'left', 'center', 'right']"
              placeholder="Inherit"
              class="w-full"
            />
          </UFormField>
          <UFormField label="Column cell display">
            <USelect
              v-model="field.cellMode"
              :items="[{ label: 'Auto', value: 'auto' }, { label: 'Colored text', value: 'color-text' }, { label: 'Colored background', value: 'color-background' }, { label: 'Gauge', value: 'gauge' }]"
              placeholder="Inherit"
              class="w-full"
            />
          </UFormField>
        </template>
      </div>
      <USwitch
        :model-value="field.valueMappings !== undefined"
        label="Override value mappings"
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
          label="Hide in visualization"
          size="sm"
        />
        <USwitch
          v-if="['line', 'area', 'bar', 'pie'].includes(type)"
          v-model="field.hideLegend"
          label="Hide in legend"
          size="sm"
        />
        <USwitch
          v-if="['line', 'area', 'bar'].includes(type)"
          v-model="field.hideTooltip"
          label="Hide in tooltip"
          size="sm"
        />
      </div>
    </div>
    <section
      v-if="type === 'table' && fields.length"
      class="space-y-space-sm"
    >
      <h3 class="text-sm font-semibold text-highlighted">
        Column order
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
          :aria-label="'Move field up ' + name"
          :disabled="index === 0"
          size="xs"
          color="neutral"
          variant="ghost"
          @click="move(name, -1)"
        />
        <UButton
          icon="i-lucide-arrow-down"
          :aria-label="'Move field down ' + name"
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
      Run a query to discover fields. Saved field settings remain available.
    </p>
  </div>
</template>
