<script setup lang="ts">
import { panelDataSourceId } from '#shared/utils/dashboard-variables'
import {
  panelSurfaceStyle,
  panelPadding,
  panelTitleClass
} from '~/features/design/utils/design-style'
import { defaultPanelOptions, panelUsesQueries } from '#shared/domain/panel'
import { reindexQueryOptions } from '~/features/panels/utils/panel-options'
import type { Panel } from '#shared/domain/panel'
import type { QueryRequest } from '#shared/domain/query'

const { t } = useLocalization()

const props = defineProps<{
  panel: Panel
  sections?: import('#shared/domain/dashboard').DashboardSection[]
  sectionId?: string | null
  draggable?: boolean
  range: QueryRequest['range']
  from?: string
  to?: string
  variables?: import('#shared/domain/variable').VariableValues
  refresh: import('#shared/domain/dashboard-refresh').DashboardRefreshEvent
  editing: boolean
  kiosk?: boolean
}>()
const { canWrite } = useAuthentication()
const emit = defineEmits<{
  edit: []
  remove: []
  duplicate: []
  move: [sectionId: string | null]
}>()
const { results, failures, loading, run } = useQueryRunner()
const snapshot = useDashboardSnapshot(
  () =>
    document.querySelector<HTMLElement>(
      '[data-panel-snapshot="' + CSS.escape(props.panel.id) + '"]'
    ),
  () => props.panel.title
)
const inspector = ref(false)
const { data: sources } = useDataSources()
const effectiveSourceId = computed(() => panelDataSourceId(props.panel, props.variables))
const configurationIssue = computed(() => {
  if (!panelUsesQueries(props.panel.type)) {
    return ''
  }

  if (!effectiveSourceId.value) {
    return 'Select a data source to connect this panel.'
  }

  if (!queries.value.length) {
    return t('dashboards.thisPanelNeedsASupportedInfluxdbQuery')
  }

  const source = sources.value.find(source => source.id === effectiveSourceId.value)

  if (source && props.panel.queryLanguage && source.queryLanguage !== props.panel.queryLanguage) {
    return t('dashboards.thisPanelUsesSelectACompatibleDataSource', {
      value1: props.panel.queryLanguage
    })
  }

  return ''
})
const statements = computed(() => [props.panel.query, ...props.panel.additionalQueries])
const activeIndices = computed(() =>
  statements.value.flatMap((query, index) => (query.trim() ? [index] : []))
)
const queries = computed(() => activeIndices.value.map(index => statements.value[index]!))
const ownAppearance = computed(() =>
  props.panel.options
    ? {
        ...props.panel.options,
        queryAliases: reindexQueryOptions(props.panel.options.queryAliases, activeIndices.value),
        queryColors: reindexQueryOptions(props.panel.options.queryColors, activeIndices.value),
        queryThresholds: reindexQueryOptions(
          props.panel.options.queryThresholds,
          activeIndices.value
        )
      }
    : undefined
)
const appearance = usePanelDesign(computed(() => ownAppearance.value ?? defaultPanelOptions()))
const menu = computed(() => [
  [snapshot.menu.value],
  [
    ...(canWrite.value
      ? [
          {
            get label() {
              return t('dashboards.edit')
            },
            icon: 'i-lucide-pencil',
            onSelect: () => emit('edit')
          }
        ]
      : []),
    ...(panelUsesQueries(props.panel.type)
      ? [
          {
            get label() {
              return t('queries.queryInspector')
            },
            icon: 'i-lucide-scan-search',
            onSelect: () => {
              inspector.value = true
            }
          }
        ]
      : [])
  ],
  ...(props.editing && canWrite.value
    ? [
        [
          ...(props.sections?.length
            ? [
                {
                  get label() {
                    return t('dashboards.moveToRow')
                  },
                  icon: 'i-lucide-rows-3',
                  children: [
                    {
                      get label() {
                        return t('dashboards.noRow')
                      },
                      disabled: !props.sectionId,
                      onSelect: () => emit('move', null)
                    },
                    ...props.sections.map(section => ({
                      label: section.title,
                      disabled: section.id === props.sectionId,
                      onSelect: () => emit('move', section.id)
                    }))
                  ]
                }
              ]
            : []),
          {
            get label() {
              return t('dashboards.duplicate')
            },
            icon: 'i-lucide-copy',
            onSelect: () => emit('duplicate')
          },
          {
            get label() {
              return t('dashboards.remove')
            },
            icon: 'i-lucide-trash-2',
            color: 'error' as const,
            onSelect: () => emit('remove')
          }
        ]
      ]
    : [])
])

function load(retainResults = false, rolling = false) {
  const dataSourceId = effectiveSourceId.value
  const inputs =
    configurationIssue.value || !panelUsesQueries(props.panel.type)
      ? []
      : queries.value.map(query => ({
          dataSourceId: dataSourceId!,
          range: props.range,
          from: props.from,
          to: props.to,
          variables: props.variables,
          query
        }))

  return run(inputs, {
    retainResults,
    rolling
  })
}

onMounted(() =>
  watch(
    () => [
      effectiveSourceId.value,
      props.panel.query,
      props.panel.additionalQueries,
      props.range,
      props.from,
      props.to,
      props.variables
    ],
    () => load(),
    {
      immediate: true,
      deep: true
    }
  )
)
watch(
  () => props.refresh,
  () => {
    if (props.refresh.mode === 'manual' || !loading.value) {
      void load(true, props.refresh.mode === 'auto')
    }
  }
)
useErrorToast(() => failures.value.join(' · '), props.panel.title + t('dashboards.queryFailed'))
</script>

<template>
  <UCard
    :as="'section'"
    :data-panel-snapshot="panel.id"
    :aria-label="panel.title"
    :style="panelSurfaceStyle(appearance.surface)"
    :data-snapshot-loading="loading"
    :ui="{ root: 'panel-surface relative flex h-full min-w-none flex-col rounded-card shadow-card', header: (appearance.surface?.hideTitle && !editing ? 'border-none p-none sm:p-none' : 'panel-heading panel-drag-handle flex min-h-control-md shrink-none items-center justify-between border-none px-space-md py-space-xs pr-control-lg sm:px-space-md sm:py-space-xs sm:pr-control-lg'), body: 'panel-body flex min-h-none min-w-none flex-fill flex-col overflow-hidden ' + panelPadding(appearance.surface) }"
  >
    <template #header>
      <div
        v-if="!appearance.surface?.hideTitle || editing"
        class="flex min-w-none items-center gap-space-sm"
      >
        <UIcon
          v-if="editing && draggable !== false"
          data-snapshot-ignore
          name="i-lucide-grip-vertical"
          class="size-icon-xs shrink-none text-dimmed"
        />
        <h2
          class="min-w-none flex-fill truncate font-semibold text-highlighted"
          :class="panelTitleClass(appearance.surface)"
          :title="panel.title"
        >
          {{ panel.title }}
        </h2>
        <FieldHelp
          v-if="panel.note"
          :text="panel.note"
        />
      </div>
      <div
        data-snapshot-ignore
        class="absolute top-space-xs right-space-xs flex shrink-none items-center"
      >
        <UIcon
          v-if="loading"
          name="i-lucide-loader-circle"
          class="mr-space-sm size-icon-xs animate-spin text-muted"
        />
        <UDropdownMenu
          v-if="!kiosk"
          :items="menu"
          :content="{ align: 'end' }"
        >
          <UButton
            icon="i-lucide-ellipsis-vertical"
            :aria-label="t('dashboards.panelActions')"
            class="panel-menu"
            :data-editing="editing"
            color="neutral"
            variant="ghost"
            size="xs"
          />
        </UDropdownMenu>
      </div>
    </template>
    <template #default>
      <USkeleton
        v-if="loading && !results.length"
        class="h-full min-h-compact"
      />
      <QueryVisualization
        v-else-if="results.length || !panelUsesQueries(panel.type)"
        :results="results"
        :type="panel.type"
        :options="appearance"
        compact
      />
      <div
        v-else
        class="flex h-full min-h-compact flex-col items-center justify-center gap-space-sm"
      >
        <UIcon
          v-if="configurationIssue"
          name="i-lucide-unplug"
          class="size-icon-md text-warning"
        />
        <span
          class="max-w-summary text-center text-sm text-muted"
        >{{ failures.length ? t('dashboards.couldNotLoadPanelData') : configurationIssue || t('dashboards.noRecordsInThisTimeRange') }}</span>
        <UButton
          v-if="failures.length"
          :label="t('dashboards.retry')"
          icon="i-lucide-refresh-cw"
          size="sm"
          color="neutral"
          variant="ghost"
          :loading="loading"
          @click="load()"
        />
        <UButton
          v-if="configurationIssue && !kiosk && canWrite"
          size="sm"
          :label="t('dashboards.configureQuery')"
          icon="i-lucide-plus"
          color="neutral"
          variant="ghost"
          @click="emit('edit')"
        />
      </div>
      <p
        v-if="failures.length && results.length"
        role="status"
        class="mt-space-xs text-xs text-warning"
      >
        {{ t('queries.refreshFailedShowingPreviousResult') }}
      </p>
      <QueryInspector
        v-model:open="inspector"
        :results="results"
        :queries="queries"
      />
    </template>
  </UCard>
</template>
