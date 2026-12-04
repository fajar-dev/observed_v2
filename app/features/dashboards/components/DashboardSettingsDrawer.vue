<script setup lang="ts">
import { formatDateTime } from '~/shared/utils/date-time'

import type { DashboardVariable } from '#shared/domain/variable'

const { t } = useLocalization()

const { data: sources } = useDataSources()
const { canWrite } = useAuthentication()
const {
  isNew,
  hasDataSources,
  folders,
  busy,
  error,
  toast,
  draft,
  original,
  editing,
  range,
  settings,
  settingsTab,
  removeOpen,
  jsonDocument,
  versionLoading,
  versions,
  settingsError,
  variableTypes,
  save,
  addVariable,
  updateVariable,
  exportDashboard,
  applyJson,
  cloneValue
} = useDashboardEditor()
const variableSourceItems = computed(() => [
  ...sources.value.map(source => ({
    label: source.name,
    value: source.id
  })),
  ...(draft.value.variables ?? [])
    .filter(variable => variable.type === 'datasource')
    .map(variable => ({
      label: t('dashboards.variablePrefix') + (variable.label || variable.name),
      value: 'variable:' + variable.name
    }))
])

function variableSource(variable: DashboardVariable) {
  const choices = draft.value.variables?.filter(item => item.type === 'datasource') ?? []
  const binding =
    variable.dataSourceVariable === undefined && choices.length === 1
      ? choices[0]!.name
      : variable.dataSourceVariable

  return binding ? 'variable:' + binding : variable.dataSourceId || sources.value[0]?.id
}

function setVariableSource(variable: DashboardVariable, value: string) {
  variable.dataSourceVariable = value.startsWith('variable:')
    ? value.slice('variable:'.length)
    : null
  variable.dataSourceId = value.startsWith('variable:') ? null : value
}

useErrorToast(() => (settings.value ? error.value || settingsError.value : ''))
</script>

<template>
  <USlideover
    v-model:open="settings"
    :title="t('dashboards.dashboardSettings')"
    :ui="{ content: 'sm:max-w-modal' }"
  >
    <template #body>
      <UTabs
        v-model="settingsTab"
        :content="false"
        :items="[{ label: t('dashboards.general'), value: 'general' }, { label: t('dashboards.variables'), value: 'variables' }, { label: t('dashboards.versions'), value: 'versions' }, { label: 'JSON', value: 'json' }]"
      />
      <div class="mt-space-lg space-y-space-lg">
        <template v-if="settingsTab === 'general'">
          <UFormField
            :label="t('dashboards.dashboardName')"
            required
          >
            <UInput
              v-model="draft.name"
              :placeholder="t('dashboards.structureMonitoringExample')"
              class="w-full"
            />
          </UFormField>
          <UFormField :label="t('dashboards.description')">
            <UTextarea
              v-model="draft.description"
              :placeholder="t('dashboards.describeThisDashboardAndItsMetrics')"
              :rows="3"
              class="w-full"
            />
          </UFormField>
          <UFormField :label="t('dashboards.folder')">
            <USelect
              :placeholder="t('common.selectAFolder')"
              :model-value="draft.folder ? 'folder:' + draft.folder : '@general'"
              :items="[{ label: t('dashboards.general'), value: '@general' }, ...[...new Set([...folders.map(item => item.name), ...(draft.folder ? [draft.folder] : [])])].map(name => ({ label: name, value: 'folder:' + name }))]"
              class="w-full"
              @update:model-value="draft.folder = $event === '@general' ? '' : $event.slice(7)"
            />
          </UFormField>
          <UButton
            size="sm"
            :label="t('dashboards.useCurrentRangeAsDefault')"
            icon="i-lucide-clock-3"
            color="neutral"
            variant="soft"
            @click="draft.range = range; toast.add({ title: 'Default time range updated', description: 'Save the dashboard to use this range when it opens.' })"
          />
          <div
            v-if="!isNew && original && canWrite"
            class="border-t border-default pt-space-lg"
          >
            <UButton
              size="sm"
              :label="t('dashboards.removeDashboard')"
              icon="i-lucide-trash-2"
              color="error"
              variant="soft"
              @click="removeOpen = true"
            />
          </div>
        </template>
        <template v-else-if="settingsTab === 'variables'">
          <p class="text-sm leading-relaxed text-muted">
            {{ t('dashboards.use') }}
            <code class="text-primary">{{ t('dashboards.variablename') }}</code>
            {{ t('common.inPanelQueries') }}
          </p>
          <UCard
            v-for="(variable, index) in draft.variables"
            :key="index"
            :ui="{ body: 'space-y-space-md' }"
          >
            <div class="flex items-start gap-space-sm">
              <UFormField
                :label="t('dashboards.name')"
                class="flex-fill"
              >
                <UInput
                  v-model="variable.name"
                  :placeholder="t('common.instance')"
                  class="w-full"
                />
              </UFormField><UButton
                size="sm"
                icon="i-lucide-trash-2"
                :aria-label="t('dashboards.removeVariable')"
                color="error"
                variant="ghost"
                @click="draft.variables?.splice(index, 1)"
              />
            </div>
            <UFormField :label="t('dashboards.displayLabel')">
              <UInput
                v-model="variable.label"
                :placeholder="t('dashboards.instance')"
                class="w-full"
              />
            </UFormField>
            <UFormField :label="t('dashboards.variableType')">
              <USelect
                :placeholder="t('common.selectVariableType')"
                :model-value="variable.type ?? 'custom'"
                :items="[...variableTypes]"
                class="w-full"
                @update:model-value="variable.type = $event"
              />
            </UFormField>
            <template v-if="variable.type === 'query'">
              <UFormField :label="t('dashboards.dataSource')">
                <USelect
                  :placeholder="t('common.selectADataSource')"
                  :model-value="variableSource(variable)"
                  :items="variableSourceItems"
                  class="w-full"
                  @update:model-value="setVariableSource(variable, $event)"
                />
              </UFormField>
              <UFormField :label="t('dashboards.variableQuery')">
                <UTextarea
                  v-model="variable.query"
                  :rows="5"
                  class="w-full font-mono"
                  :placeholder="t('common.bucketsOrAMetadataQueryReturningOneColumn')"
                />
              </UFormField>
            </template>
            <div class="flex gap-space-lg">
              <UCheckbox
                v-model="variable.multi"
                :disabled="variable.type === 'datasource'"
                :label="t('dashboards.allowMultipleValues')"
              /><UCheckbox
                v-model="variable.includeAll"
                :disabled="variable.type === 'datasource'"
                :label="t('dashboards.includeAllOption')"
              />
            </div>
            <UFormField
              v-if="variable.type !== 'query' && variable.type !== 'datasource'"
              :label="t('dashboards.values')"
              hint="Comma separated"
            >
              <UInput
                :placeholder="t('common.api01Api02')"
                :model-value="variable.values.join(', ')"
                class="w-full"
                @change="updateVariable(variable, ($event.target as HTMLInputElement).value)"
              />
            </UFormField>
            <UFormField :label="t('dashboards.defaultValue')">
              <USelect
                v-model="variable.current"
                :placeholder="t('common.selectADefaultValue')"
                :items="variable.values"
                class="w-full"
              />
            </UFormField>
          </UCard>
          <UButton
            size="sm"
            :label="t('dashboards.addVariable')"
            icon="i-lucide-plus"
            color="neutral"
            variant="soft"
            :disabled="(draft.variables?.length ?? 0) >= 20"
            @click="addVariable"
          />
        </template>
        <template v-else-if="settingsTab === 'versions'">
          <p class="text-sm text-muted">
            {{ t('dashboards.eachSaveCreatesAVersionRestoreAPreviousVersionIntoTheEditorReview') }}
          </p>
          <USkeleton
            v-if="versionLoading"
            class="h-compact"
          />
          <UEmpty
            v-else-if="!versions.length"
            :title="t('dashboards.noPreviousVersions')"
            :description="t('dashboards.versionHistoryStartsAfterTheNextDashboardUpdate')"
            size="sm"
          />
          <div
            v-for="version in versions"
            :key="version.id"
            class="flex items-center justify-between gap-space-md border-b border-default pb-space-md"
          >
            <div>
              <p class="text-sm font-medium">
                {{ t('dashboards.version') }} {{ version.snapshot.revision || 1 }}
              </p><p class="mt-space-xs text-xs text-muted">
                {{ formatDateTime(version.updatedAt) }}
              </p>
            </div>
            <UButton
              size="sm"
              :label="t('dashboards.restore')"
              color="neutral"
              variant="soft"
              @click="draft = cloneValue({ ...version.snapshot, revision: original?.revision ?? 1 }); settings = false; editing = true"
            />
          </div>
        </template>
        <template v-else>
          <UTextarea
            v-model="jsonDocument"
            :placeholder="t('dashboards.pasteDashboardJsonHere')"
            class="w-full font-mono"
            :rows="24"
            :aria-label="t('dashboards.dashboardJson')"
          />
          <div class="flex min-w-none flex-wrap items-center gap-space-sm">
            <UButton
              size="sm"
              :label="t('dashboards.applyJsonToDraft')"
              @click="applyJson"
            /><UButton
              size="sm"
              :label="t('dashboards.downloadJson')"
              icon="i-lucide-download"
              color="neutral"
              variant="soft"
              @click="exportDashboard"
            />
          </div>
        </template>
      </div>
    </template>
    <template #footer>
      <UButton
        size="sm"
        :label="t('dashboards.saveDashboard')"
        :disabled="isNew && !hasDataSources"
        icon="i-lucide-save"
        :loading="busy"
        @click="save"
      /><UButton
        size="sm"
        :label="t('dashboards.close')"
        color="neutral"
        variant="ghost"
        @click="settings = false"
      />
    </template>
  </USlideover>
</template>
