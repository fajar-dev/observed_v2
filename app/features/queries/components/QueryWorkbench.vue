<script setup lang="ts">
import { cloneValue } from '#shared/utils/clone'
import type { ThresholdSettings } from '#shared/domain/threshold'
import type { QueryRequest } from '#shared/domain/query'
import type { DataSourceOption } from '#shared/domain/data-source'

const { t } = useLocalization()

const props = defineProps<{
  labels?: boolean
  source?: DataSourceOption
  range: QueryRequest['range']
}>()
const queries = defineModel<string[]>({ required: true })
const thresholds = defineModel<Record<string, ThresholdSettings>>('thresholds', {
  default: () => ({})
})
const colors = defineModel<Record<string, string>>('colors', { default: () => ({}) })
const aliases = defineModel<Record<string, string>>('aliases', { default: () => ({}) })
const emit = defineEmits<{
  'run': []
  'remove-query': [index: number]
}>()
const collapsed = ref<number[]>([])

function update(index: number, value: string) {
  queries.value = queries.value.map((query, position) => (index === position ? value : query))
}

function duplicate(index: number) {
  const settings = thresholds.value[String(index)]

  if (settings) {
    thresholds.value = {
      ...thresholds.value,
      [String(queries.value.length)]: cloneValue(settings)
    }
  }

  const color = colors.value[String(index)]

  if (color) {
    colors.value = {
      ...colors.value,
      [String(queries.value.length)]: color
    }
  }

  const alias = aliases.value[String(index)]

  if (alias) {
    aliases.value = {
      ...aliases.value,
      [String(queries.value.length)]: alias
    }
  }

  queries.value = [...queries.value, queries.value[index]!]
}

function label(index: number, value: string) {
  const next = { ...aliases.value }

  if (value.trim()) {
    next[String(index)] = value
  } else {
    aliases.value = Object.fromEntries(
      Object.entries(next).filter(([key]) => key !== String(index))
    )

    return
  }

  aliases.value = next
}

function remove(index: number) {
  queries.value = queries.value.filter((_query, position) => position !== index)
  collapsed.value = []
  emit('remove-query', index)
}
</script>

<template>
  <div class="space-y-space-md">
    <section
      v-for="(query, index) in queries"
      :key="index"
      class="rounded-lg border border-muted bg-default shadow-card overflow-hidden"
    >
      <header
        class="flex items-center justify-between border-b border-default bg-elevated-muted px-space-md py-space-sm"
      >
        <button
          type="button"
          class="flex min-w-none cursor-pointer items-center gap-space-sm"
          :aria-expanded="!collapsed.includes(index)"
          :aria-label="t('queries.toggleQuery') + String.fromCharCode(65 + index)"
          @click="collapsed = collapsed.includes(index) ? collapsed.filter(item => item !== index) : [...collapsed, index]"
        >
          <UIcon
            :name="collapsed.includes(index) ? 'i-lucide-chevron-right' : 'i-lucide-chevron-down'"
            class="size-icon-xs text-muted"
          />
          <span
            class="grid size-icon-md place-items-center rounded-md bg-primary-soft font-mono text-xs text-primary"
          >{{ String.fromCharCode(65 + index) }}</span>
          <span
            class="truncate text-xs text-muted"
            :title="source?.name"
          >{{ source?.name || 'Select a data source' }}</span>
        </button>
        <div class="flex shrink-none gap-space-xs">
          <UButton
            icon="i-lucide-copy"
            :aria-label="t('queries.duplicateQuery') + String.fromCharCode(65 + index)"
            color="neutral"
            size="xs"
            variant="ghost"
            :disabled="queries.length >= 10"
            @click="duplicate(index)"
          />
          <UButton
            icon="i-lucide-trash-2"
            :aria-label="t('queries.removeQuery') + String.fromCharCode(65 + index)"
            color="neutral"
            size="xs"
            variant="ghost"
            :disabled="queries.length <= 1"
            @click="remove(index)"
          />
        </div>
      </header>
      <div
        v-show="!collapsed.includes(index)"
        class="space-y-space-md p-space-lg"
      >
        <UFormField
          v-if="labels !== false"
          :label="t('queries.seriesLabel')"
          :description="t('queries.seriesLabelHelp', { tag: '${__field.labels.channel}' })"
        >
          <template #hint>
            <PanelFieldHelp :text="t('queries.labelPriorityHelp')" />
          </template>
          <UInput
            :model-value="aliases[String(index)] ?? ''"
            :placeholder="t('panels.automatic')"
            :aria-label="t('queries.queryLabel', { query: String.fromCharCode(65 + index) })"
            class="w-full"
            :maxlength="500"
            @update:model-value="label(index, $event)"
          />
        </UFormField>
        <QueryEditor
          :model-value="query"
          :source="props.source"
          :range="range"
          builder
          @update:model-value="update(index, $event)"
          @run="$emit('run')"
        />
      </div>
    </section>
    <UButton
      size="sm"
      :label="t('queries.addQuery')"
      icon="i-lucide-plus"
      color="neutral"
      variant="soft"
      :disabled="queries.length >= 10"
      @click="queries = [...queries, '']"
    />
  </div>
</template>
