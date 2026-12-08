<script setup lang="ts">
import type { ValueMapping } from '#shared/domain/value-mapping'

const { t } = useLocalization()

withDefaults(defineProps<{ allowColor?: boolean }>(), { allowColor: true })

const mappings = defineModel<ValueMapping[] | undefined>()
const types = [
  {
    get label() {
      return t('panels.value')
    },
    value: 'value'
  },
  {
    get label() {
      return t('panels.range')
    },
    value: 'range'
  },
  {
    get label() {
      return t('panels.null')
    },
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
</script>

<template>
  <section class="space-y-space-md">
    <p class="text-xs text-muted">
      {{ t('panels.valueLabelsHelp') }}
    </p>
    <div
      v-for="(mapping, index) in mappings"
      :key="index"
      class="space-y-space-sm rounded-md bg-muted p-space-md"
    >
      <div class="flex items-center gap-space-xs">
        <USelect
          :model-value="mapping.type"
          :items="types"
          :placeholder="t('panels.mappingType')"
          :aria-label="t('panels.mappingTypePrefix') + (index + 1)"
          class="min-w-none flex-fill"
          @update:model-value="change(index, $event)"
        />
        <UButton
          icon="i-lucide-arrow-up"
          :aria-label="t('panels.moveMappingUp') + (index + 1)"
          :disabled="index === 0"
          color="neutral"
          variant="ghost"
          size="xs"
          @click="move(index, -1)"
        />
        <UButton
          icon="i-lucide-arrow-down"
          :aria-label="t('panels.moveMappingDown') + (index + 1)"
          :disabled="index === (mappings?.length ?? 0) - 1"
          color="neutral"
          variant="ghost"
          size="xs"
          @click="move(index, 1)"
        />
        <UButton
          icon="i-lucide-x"
          :aria-label="t('panels.removeMapping') + (index + 1)"
          color="neutral"
          variant="ghost"
          size="xs"
          @click="mappings = mappings?.filter((_, position) => position !== index)"
        />
      </div>
      <UFormField
        v-if="mapping.type === 'value'"
        :label="t('panels.value')"
      >
        <UInput
          :model-value="String(mapping.value)"
          :placeholder="t('common.0TrueOrAStatus')"
          :aria-label="t('panels.mappingValue') + (index + 1)"
          class="w-full"
          @update:model-value="mapping.value = String($event)"
        />
      </UFormField>
      <FormFieldGrid
        v-if="mapping.type === 'range'"
        class="grid-cols-pair gap-space-sm"
      >
        <PanelNumberField
          :model-value="mapping.from ?? undefined"
          :label="t('panels.from')"
          :placeholder="t('panels.noLowerLimit')"
          @update:model-value="mapping.from = $event ?? null"
        />
        <PanelNumberField
          :model-value="mapping.to ?? undefined"
          :label="t('panels.to')"
          :placeholder="t('panels.noUpperLimit')"
          @update:model-value="mapping.to = $event ?? null"
        />
      </FormFieldGrid>
      <p
        v-if="mapping.type === 'range' && mapping.from !== null && mapping.to !== null && mapping.from > mapping.to"
        class="text-xs text-error"
      >
        {{ t('panels.fromMustNotExceedTo') }}
      </p>
      <UFormField :label="t('panels.displayText')">
        <UInput
          v-model="mapping.text"
          :placeholder="t('panels.keepOriginalValue')"
          :aria-label="t('panels.mappingText') + (index + 1)"
          class="w-full"
        />
      </UFormField>
      <div
        v-if="allowColor"
        class="flex flex-wrap items-center justify-between gap-space-sm"
      >
        <USwitch
          :model-value="!!mapping.color"
          :label="t('panels.customColor')"
          size="sm"
          @update:model-value="mapping.color = $event ? '#73bf69' : undefined"
        />
        <ColorField
          v-if="mapping.color"
          v-model="mapping.color"
          :label="t('panels.mappingColor') + (index + 1)"
        />
      </div>
    </div>
    <UButton
      :label="t('panels.addMapping')"
      icon="i-lucide-plus"
      color="neutral"
      variant="soft"
      :disabled="(mappings?.length ?? 0) >= 100"
      @click="add('value')"
    />
  </section>
</template>
