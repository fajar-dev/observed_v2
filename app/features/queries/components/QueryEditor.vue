<script setup lang="ts">
import type { QueryRequest } from '#shared/domain/query'
import type { DataSource } from '#shared/domain/data-source'

const { t, localizeChoices } = useLocalization()

const props = defineProps<{
  source?: DataSource
  range: QueryRequest['range']
  builder?: boolean
}>()
const query = defineModel<string>({ required: true })
const emit = defineEmits<{ run: [] }>()
const {
  mode,
  measurement,
  field,
  aggregation,
  measurements,
  fields,
  tags,
  tagKeys,
  busy,
  error,
  lines,
  discover,
  useStarter
} = useQueryBuilder(props, query)
useErrorToast(error, () => t('queries.couldNotLoadQueryFields'))
</script>

<template>
  <div class="space-y-space-md">
    <div
      v-if="builder"
      class="flex flex-wrap items-center justify-between gap-space-sm"
    >
      <div class="flex items-center gap-space-sm text-xs text-muted">
        <UIcon
          name="i-lucide-database"
          class="size-icon-xs"
        /><span>{{ source?.queryLanguage === 'flux' ? 'Flux' : 'InfluxQL' }}</span>
      </div>
      <UTabs
        v-model="mode"
        :items="[{ label: t('queries.builder'), value: 'builder' }, { label: t('queries.code'), value: 'code' }]"
        :content="false"
      />
    </div>
    <template v-if="mode === 'builder' && builder && source">
      <div class="flex flex-wrap gap-space-md">
        <UFormField
          :label="t('common.from')"
          class="min-w-field-sm flex-fill"
        >
          <div class="flex gap-space-xs">
            <USelectMenu
              v-model="measurement"
              :items="measurements"
              create-item
              class="min-w-none flex-fill"
              :placeholder="t('common.selectMeasurement')"
              :loading="busy"
              @create="measurement = $event"
            />
            <UButton
              size="sm"
              icon="i-lucide-refresh-cw"
              :aria-label="t('queries.discoverMeasurements')"
              color="neutral"
              variant="ghost"
              :disabled="busy"
              @click="discover('measurement')"
            />
          </div>
        </UFormField>
        <UFormField
          :label="t('common.select')"
          class="min-w-field-sm flex-fill"
        >
          <div class="flex gap-space-xs">
            <USelectMenu
              v-model="field"
              :items="fields"
              create-item
              class="min-w-none flex-fill"
              :placeholder="t('common.selectField')"
              :disabled="!measurement"
              @create="field = $event"
            />
            <UButton
              size="sm"
              icon="i-lucide-refresh-cw"
              :aria-label="t('queries.discoverFields')"
              color="neutral"
              variant="ghost"
              :disabled="!measurement || busy"
              @click="discover('field')"
            />
          </div>
        </UFormField>
        <UFormField
          :label="t('common.aggregate')"
          class="min-w-field-sm"
        >
          <USelect
            v-model="aggregation"
            :placeholder="t('common.selectAggregation')"
            :items="localizeChoices(['raw', 'mean', 'min', 'max', 'sum', 'count', 'last'])"
            class="w-full"
          />
        </UFormField>
      </div>
      <div
        v-for="(tag, index) in tags"
        :key="index"
        class="flex items-center gap-space-sm"
      >
        <span class="w-space-page text-xs text-dimmed">{{ index ? 'AND' : 'WHERE' }}</span>
        <USelectMenu
          v-model="tag.key"
          size="sm"
          :items="tagKeys"
          create-item
          :placeholder="t('queries.tagName')"
          :aria-label="t('queries.tagName')"
          class="w-field-sm"
          @create="tag.key = $event"
        />
        <span class="text-muted">=</span>
        <UInput
          v-model="tag.value"
          size="sm"
          :placeholder="t('queries.tagValue')"
          :aria-label="t('queries.tagValue')"
          class="min-w-none flex-fill"
        />
        <UButton
          size="sm"
          icon="i-lucide-x"
          :aria-label="t('queries.removeFilter')"
          color="neutral"
          variant="ghost"
          @click="tags.splice(index, 1)"
        />
      </div>
      <div class="flex flex-wrap items-center justify-between gap-space-sm">
        <UButton
          size="sm"
          :label="t('queries.addTagFilter')"
          icon="i-lucide-plus"
          color="neutral"
          variant="ghost"
          :disabled="tags.length >= 10"
          @click="tags.push({ key: '', value: '' })"
        />
        <UButton
          size="sm"
          :label="t('queries.viewGeneratedQuery')"
          icon="i-lucide-code"
          color="neutral"
          variant="ghost"
          :disabled="!query.trim()"
          @click="mode = 'code'"
        />
      </div>
      <p class="text-xs text-dimmed">
        {{ t('queries.chooseAMeasurementAndField') }}
      </p>
    </template>
    <div
      v-else
      class="flex overflow-hidden rounded-md bg-muted"
    >
      <div
        aria-hidden="true"
        class="w-space-xxl shrink-none border-r border-default py-space-sm text-center font-mono text-xs leading-code text-dimmed"
      >
        <div
          v-for="line in Math.min(lines, 20)"
          :key="line"
        >
          {{ line }}
        </div>
      </div>
      <UTextarea
        v-model="query"
        :aria-label="t('queries.query')"
        class="min-w-none flex-fill"
        :ui="{ base: 'font-mono leading-code rounded-none ring-none focus-visible:ring-none border-none text-sm py-space-sm' }"
        :rows="Math.min(lines, 20)"
        spellcheck="false"
        :placeholder="t('queries.writeAQueryOrSwitchToBuilder')"
        @keydown.meta.enter.prevent="emit('run')"
        @keydown.ctrl.enter.prevent="emit('run')"
      />
    </div>
    <div
      v-if="mode === 'code' || !builder"
      class="flex justify-between gap-space-sm text-xs text-dimmed"
    >
      <UButton
        v-if="!query.trim() && source"
        :label="t('queries.insertStarterQuery')"
        color="neutral"
        variant="link"
        size="xs"
        @click="useStarter"
      />
      <span v-else>{{ query.length.toLocaleString(getFormattingLocale()) }} {{ t('common.characters') }}</span>
      <span>{{ t('queries.ctrlEnterToRun') }}</span>
    </div>
  </div>
</template>
