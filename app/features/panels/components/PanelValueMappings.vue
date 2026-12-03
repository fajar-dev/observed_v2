<script setup lang="ts">
import type { ValueMapping } from '#shared/domain/value-mapping'

const mappings = defineModel<ValueMapping[] | undefined>()
const types = [
  {
    label: 'Value',
    value: 'value'
  },
  {
    label: 'Range',
    value: 'range'
  },
  {
    label: 'Null',
    value: 'null'
  }
]

function rule(type: ValueMapping['type']): ValueMapping {
  return type === 'value'
    ? {
        type,
        value: ''
      }
    : type === 'range'
      ? {
          type,
          from: null,
          to: null
        }
      : { type }
}

function add(type: ValueMapping['type']) {
  mappings.value = [...(mappings.value ?? []), rule(type)]
}

function change(index: number, type: string) {
  if (!['value', 'range', 'null'].includes(type)) {
    return
  }

  const previous = mappings.value![index]!
  mappings.value![index] = {
    ...rule(type as ValueMapping['type']),
    text: previous.text,
    color: previous.color
  }
}

function move(index: number, direction: number) {
  const items = [...(mappings.value ?? [])]
  const target = index + direction

  if (target < 0 || target >= items.length) {
    return
  }

  ;[items[index], items[target]] = [items[target]!, items[index]!]
  mappings.value = items
}

const actions = types.map(item => ({
  ...item,
  onSelect: () => add(item.value as ValueMapping['type'])
}))
</script>

<template>
  <section class="space-y-space-md border-t border-default pt-space-lg">
    <h3 class="text-sm font-semibold text-highlighted">
      Value mappings
    </h3>
    <p class="text-xs text-muted">
      First match wins. Range limits are inclusive.
    </p>
    <div
      v-for="(mapping, index) in mappings"
      :key="index"
      class="space-y-space-sm rounded-md border border-default p-space-md"
    >
      <div class="flex items-center gap-space-xs">
        <USelect
          :model-value="mapping.type"
          :items="types"
          placeholder="Mapping type"
          :aria-label="'Mapping type ' + (index + 1)"
          class="min-w-none flex-fill"
          @update:model-value="change(index, $event)"
        />
        <UButton
          icon="i-lucide-arrow-up"
          :aria-label="'Move mapping up ' + (index + 1)"
          :disabled="index === 0"
          color="neutral"
          variant="ghost"
          size="xs"
          @click="move(index, -1)"
        />
        <UButton
          icon="i-lucide-arrow-down"
          :aria-label="'Move mapping down ' + (index + 1)"
          :disabled="index === (mappings?.length ?? 0) - 1"
          color="neutral"
          variant="ghost"
          size="xs"
          @click="move(index, 1)"
        />
        <UButton
          icon="i-lucide-x"
          :aria-label="'Remove mapping ' + (index + 1)"
          color="neutral"
          variant="ghost"
          size="xs"
          @click="mappings = mappings?.filter((_, position) => position !== index)"
        />
      </div>
      <UFormField
        v-if="mapping.type === 'value'"
        label="Value"
      >
        <UInput
          :model-value="String(mapping.value)"
          placeholder="0, true, or a status"
          :aria-label="'Mapping value ' + (index + 1)"
          class="w-full"
          @update:model-value="mapping.value = String($event)"
        />
      </UFormField>
      <div
        v-if="mapping.type === 'range'"
        class="grid grid-cols-pair gap-space-sm"
      >
        <PanelNumberField
          :model-value="mapping.from ?? undefined"
          label="From"
          placeholder="No lower limit"
          @update:model-value="mapping.from = $event ?? null"
        />
        <PanelNumberField
          :model-value="mapping.to ?? undefined"
          label="To"
          placeholder="No upper limit"
          @update:model-value="mapping.to = $event ?? null"
        />
      </div>
      <p
        v-if="mapping.type === 'range' && mapping.from !== null && mapping.to !== null && mapping.from > mapping.to"
        class="text-xs text-error"
      >
        From must not exceed To.
      </p>
      <UFormField label="Display text">
        <UInput
          v-model="mapping.text"
          placeholder="Keep original value"
          :aria-label="'Mapping text ' + (index + 1)"
          class="w-full"
        />
      </UFormField>
      <div class="flex flex-wrap items-center justify-between gap-space-sm">
        <USwitch
          :model-value="!!mapping.color"
          label="Custom color"
          size="sm"
          @update:model-value="mapping.color = $event ? '#73bf69' : undefined"
        />
        <ColorField
          v-if="mapping.color"
          v-model="mapping.color"
          :label="'Mapping color ' + (index + 1)"
        />
      </div>
    </div>
    <UDropdownMenu :items="actions">
      <UButton
        label="Add mapping"
        icon="i-lucide-plus"
        color="neutral"
        variant="outline"
        :disabled="(mappings?.length ?? 0) >= 100"
      />
    </UDropdownMenu>
  </section>
</template>
