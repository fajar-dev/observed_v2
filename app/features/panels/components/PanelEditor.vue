<script setup lang="ts">
import {
  panelSurfaceStyle,
  panelPadding,
  panelTitleClass
} from '~/features/design/utils/design-style'
import { toSensorMapSeries, transformResults } from '~/features/queries/domain/time-series'
import { panelUsesQueries, visualizationCatalog } from '#shared/domain/panel'
import type { Panel } from '#shared/domain/panel'
import type { PanelEditorInput } from '~/features/panels/composables/usePanelEditor'

const { t, translate } = useLocalization()

const props = defineProps<PanelEditorInput>()
const mobileSection = ref('data')
const title = computed(() => (props.creating ? t('dashboards.addPanel') : t('panels.editPanel')))
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{
  apply: [panel: Panel]
  closed: []
}>()
const {
  draft,
  previewOptions,
  queries,
  effectiveSourceId,
  source,
  sourceItems,
  sourceSelection,
  results,
  loading,
  tab,
  inspector,
  textFields,
  run,
  apply,
  removeQuerySettings
} = usePanelEditor(props, open, panel => emit('apply', panel))
provideSensorMapPlacement(draft)
const styledPreview = usePanelDesign(previewOptions)
const sampleSeries = computed(() =>
  toSensorMapSeries(transformResults(results.value, styledPreview.value), styledPreview.value)
)
const markerSeries = computed(() =>
  sampleSeries.value.map(item => ({
    label: item.label,
    value: item.id ?? item.label
  }))
)
const seriesCount = computed(() => (results.value.length ? sampleSeries.value.length : undefined))
const hasHistory = computed(() =>
  results.value.length
    ? sampleSeries.value.some(
        item => item.hasHistory || item.points.length > 1 || (item.statistics?.count ?? 0) > 1
      )
    : undefined
)
</script>

<template>
  <UModal
    v-model:open="open"
    fullscreen
    :title="title"
    :ui="{ content: 'rounded-none', header: 'hidden', body: 'flex min-h-none flex-col p-none sm:p-none' }"
    :close="false"
    @after:leave="emit('closed')"
  >
    <template #body>
      <header
        class="flex shrink-none flex-wrap items-center justify-between gap-space-md border-b border-default bg-default px-space-lg py-space-md"
      >
        <h1 class="min-w-none flex-fill truncate text-sm font-semibold text-highlighted">
          {{ title }}
        </h1>
        <USelect
          v-model="draft.type"
          :placeholder="t('common.selectVisualization')"
          :items="visualizationCatalog.map(item => ({ label: translate(item.label), value: item.value, icon: item.icon }))"
          :aria-label="t('common.selectVisualization')"
          class="w-field-sm max-w-full"
          size="sm"
        />
        <div class="flex min-w-none flex-wrap items-center gap-space-sm">
          <UButton
            size="sm"
            :label="t('panels.discard')"
            color="neutral"
            variant="soft"
            @click="open = false"
          /><UButton
            size="sm"
            :label="t('panels.applyPanel')"
            icon="i-lucide-check"
            @click="apply"
          />
        </div>
      </header>
      <UTabs
        v-model="mobileSection"
        :items="[{ label: t('panels.dataAndPreview'), value: 'data' }, { label: t('common.appearance'), value: 'appearance' }]"
        :content="false"
        class="border-b border-default bg-default px-space-lg py-space-sm lg:hidden"
      />
      <div
        class="grid min-h-none flex-fill overflow-y-auto bg-muted lg:grid-cols-editor lg:overflow-y-hidden"
      >
        <div
          class="min-w-none flex-col lg:min-h-none lg:overflow-hidden"
          :class="mobileSection === 'data' ? 'flex' : 'hidden lg:flex'"
        >
          <div
            class="border-b border-default p-space-lg"
            :class="panelUsesQueries(draft.type) ? 'shrink-none' : 'flex min-h-placeholder flex-fill flex-col'"
          >
            <div
              class="rounded-lg border border-muted bg-default shadow-card flex flex-col"
              :style="panelSurfaceStyle(styledPreview.surface)"
              :class="[panelUsesQueries(draft.type) ? 'h-placeholder' : 'min-h-none flex-fill', panelPadding(styledPreview.surface)]"
            >
              <div
                v-if="!styledPreview.surface?.hideTitle"
                class="mb-space-lg flex items-center justify-between"
              >
                <h2
                  class="min-w-none flex-fill font-semibold text-highlighted"
                  :class="panelTitleClass(styledPreview.surface)"
                >
                  {{ draft.title || t('panels.newPanel') }}
                </h2><span
                  v-if="loading"
                  class="flex items-center gap-space-sm text-xs text-muted"
                ><UIcon
                  name="i-lucide-loader-circle"
                  class="size-icon-xs animate-spin"
                />{{ t('panels.updatingPreview') }}</span>
              </div>
              <div class="min-h-none flex-fill">
                <QueryVisualization
                  :results="results"
                  :type="draft.type"
                  :options="styledPreview"
                  compact
                />
              </div>
            </div>
          </div>
          <div
            v-if="panelUsesQueries(draft.type)"
            class="flex min-h-placeholder flex-fill flex-col bg-default lg:min-h-none"
          >
            <div
              class="flex shrink-none flex-wrap items-center justify-between gap-space-md border-b border-default px-space-lg py-space-xs"
            >
              <UTabs
                v-model="tab"
                :items="[{ label: t('panels.queries'), value: 'queries' }, { label: t('panels.fieldSettings'), value: 'transform' }]"
                :content="false"
              />
              <UButton
                :label="t('queries.queryInspector')"
                icon="i-lucide-scan-search"
                color="neutral"
                variant="ghost"
                size="xs"
                @click="inspector = true"
              />
            </div>
            <div class="space-y-space-lg p-space-lg lg:min-h-none lg:flex-fill lg:overflow-y-auto">
              <template v-if="tab === 'queries'">
                <div class="flex flex-wrap items-center justify-between gap-space-md">
                  <div class="flex min-w-none max-w-full flex-wrap items-center gap-space-sm">
                    <span
                      class="text-xs text-muted"
                    >{{ t('panels.influxSource') }}</span><ResourceSelect
                      v-model="sourceSelection"
                      path="data-sources"
                      :placeholder="t('common.selectADataSource')"
                      size="sm"
                      :extra-items="sourceItems"
                      :aria-label="t('panels.panelDataSource')"
                      class="w-sidebar min-w-none max-w-full"
                    />
                  </div>
                  <UButton
                    size="sm"
                    :label="t('panels.runQueries')"
                    icon="i-lucide-play"
                    :loading="loading"
                    :disabled="!effectiveSourceId || !queries.some(query => query.trim())"
                    @click="run"
                  />
                </div>
                <QueryWorkbench
                  v-model="queries"
                  v-model:aliases="draft.options!.queryAliases"
                  v-model:colors="draft.options!.queryColors"
                  v-model:thresholds="draft.options!.queryThresholds"
                  :labels="draft.type !== 'table'"
                  :source="source"
                  :range="range"
                  @run="run"
                  @remove-query="removeQuerySettings"
                />
              </template>
              <template v-else>
                <PanelFieldOptions
                  v-model="draft.options!"
                  :fields="textFields"
                  :type="draft.type"
                />
              </template>
            </div>
          </div>
        </div>
        <PanelAppearanceForm
          v-model="draft"
          :sensor-series="markerSeries"
          :series-count="seriesCount"
          :has-history="hasHistory"
          :query-indices="queries.flatMap((query, index) => query.trim() ? [index] : [])"
          :fields="textFields"
          :class="mobileSection === 'appearance' ? 'block' : 'hidden lg:block'"
        />
      </div>
      <QueryInspector
        v-model:open="inspector"
        :results="results"
        :queries="queries"
      />
    </template>
  </UModal>
</template>
