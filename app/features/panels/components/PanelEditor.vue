<script setup lang="ts">
import { panelUsesQueries } from '#shared/domain/panel'
import type { Panel } from '#shared/domain/panel'
import type { PanelEditorInput } from '~/features/panels/composables/usePanelEditor'

const { t } = useLocalization()

const props = defineProps<PanelEditorInput>()
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{
  apply: [panel: Panel]
  closed: []
}>()
const {
  draft,
  options,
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
  removeQueryAlias
} = usePanelEditor(props, open, panel => emit('apply', panel))
</script>

<template>
  <UModal
    v-model:open="open"
    fullscreen
    :title="t('panels.editPanel')"
    :ui="{ content: 'rounded-none', header: 'hidden', body: 'flex min-h-none flex-col p-none sm:p-none' }"
    :close="false"
    @after:leave="emit('closed')"
  >
    <template #body>
      <header
        class="flex shrink-none flex-wrap items-center justify-between gap-space-md border-b border-default bg-default px-space-lg py-space-md"
      >
        <h1 class="min-w-none flex-fill truncate text-sm font-semibold text-highlighted">
          {{ t('panels.editPanel') }}
        </h1>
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
      <div
        class="grid min-h-none flex-fill overflow-y-auto bg-muted lg:grid-cols-editor lg:overflow-y-hidden"
      >
        <div class="flex min-w-none flex-col lg:min-h-none lg:overflow-hidden">
          <div
            class="border-b border-default p-space-lg"
            :class="panelUsesQueries(draft.type) ? 'shrink-none' : 'flex min-h-placeholder flex-fill flex-col'"
          >
            <div
              class="rounded-lg border border-muted bg-default shadow-card flex flex-col p-space-lg"
              :class="panelUsesQueries(draft.type) ? 'h-placeholder' : 'min-h-none flex-fill'"
            >
              <div class="mb-space-lg flex items-center justify-between">
                <h2 class="text-sm font-semibold text-highlighted">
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
                  :options="previewOptions"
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
                :label="t('panels.queryInspector')"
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
                    <span class="text-xs text-muted">{{ t('panels.dataSource') }}</span><USelect
                      v-model="sourceSelection"
                      :placeholder="t('common.selectADataSource')"
                      size="sm"
                      :items="sourceItems"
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
                <div
                  v-if="queries.length"
                  class="grid gap-space-sm lg:grid-cols-pair"
                >
                  <UFormField
                    v-for="(_query, index) in queries"
                    :key="index"
                    :label="t('panels.query') + String.fromCharCode(65 + index) + ' display name'"
                  >
                    <UInput
                      :model-value="options.queryAliases?.[String(index)]"
                      :placeholder="t('panels.autoMeasurementOrTagDevice')"
                      class="w-full"
                      @update:model-value="options.queryAliases = { ...options.queryAliases, [String(index)]: String($event) }"
                    />
                  </UFormField>
                </div>
                <QueryWorkbench
                  v-model="queries"
                  :source="source"
                  :range="range"
                  @run="run"
                  @remove-query="removeQueryAlias"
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
          :columns="columns ?? 12"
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
