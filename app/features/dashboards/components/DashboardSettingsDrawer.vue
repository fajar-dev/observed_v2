<script setup lang="ts">
import { formatDateTime } from '~/shared/utils/date-time'

import { refreshOptionsFor } from '#shared/domain/dashboard-refresh'
import { ranges } from '#shared/domain/query'

const { t, localizeOptions } = useLocalization()

const { canWrite } = useAuthentication()
const {
  isNew,
  hasDataSources,
  folders,
  busy,
  error,
  draft,
  original,
  settings,
  settingsTab,
  removeOpen,
  jsonDocument,
  versionLoading,
  versions,
  versionPage,
  versionLimit,
  versionTotal,
  restoreVersion,
  settingsError,
  save,
  exportDashboard,
  applyJson
} = useDashboardEditor()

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
        :items="[{ label: t('dashboards.general'), value: 'general' }, { label: t('common.appearance'), value: 'appearance' }, { label: t('dashboards.variables'), value: 'variables' }, ...(!isNew ? [{ label: t('dashboards.versions'), value: 'versions' }] : []), { label: t('dashboards.advanced'), value: 'json' }]"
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
          <UFormField
            v-if="folders.length || draft.folder"
            :label="t('dashboards.folder')"
          >
            <USelect
              :placeholder="t('common.selectAFolder')"
              :model-value="draft.folder ? 'folder:' + draft.folder : '@general'"
              :items="[{ label: t('dashboards.general'), value: '@general' }, ...[...new Set([...folders.map(item => item.name), ...(draft.folder ? [draft.folder] : [])])].map(name => ({ label: name, value: 'folder:' + name }))]"
              class="w-full"
              @update:model-value="draft.folder = $event === '@general' ? '' : $event.slice(7)"
            />
          </UFormField>
          <UFormField :label="t('dashboards.defaultTimeRange')">
            <template #hint>
              <FieldHelp :text="t('dashboards.defaultTimeRangeHelp')" />
            </template>
            <USelect
              v-model="draft.range"
              :placeholder="t('common.selectFieldValue', { field: t('dashboards.defaultTimeRange') })"
              :items="localizeOptions([...ranges])"
              class="w-full"
            />
          </UFormField>
          <UFormField :label="t('dashboards.defaultRefresh')">
            <template #hint>
              <FieldHelp :text="t('dashboards.defaultRefreshHelp')" />
            </template>
            <USelect
              v-model="draft.refresh"
              :placeholder="t('common.selectFieldValue', { field: t('dashboards.defaultRefresh') })"
              :items="refreshOptionsFor(draft.refresh)"
              class="w-full"
            />
          </UFormField>
        </template>
        <LazyDashboardDesignOptions
          v-else-if="settingsTab === 'appearance'"
          v-model="draft"
        />
        <template v-else-if="settingsTab === 'variables'">
          <DashboardVariableSettings />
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
                {{ t('dashboards.version') }} {{ version.revision }}
              </p><p class="mt-space-xs text-xs text-muted">
                {{ formatDateTime(version.updatedAt) }}
              </p>
            </div>
            <UButton
              size="sm"
              :label="t('dashboards.restore')"
              color="neutral"
              variant="soft"
              @click="restoreVersion(version.id)"
            />
          </div>
          <ListPagination
            v-model:page="versionPage"
            v-model:limit="versionLimit"
            :total="versionTotal"
          />
        </template>
        <template v-else>
          <div class="flex items-center gap-space-sm text-sm text-muted">
            <span>{{ t('dashboards.advancedJsonSummary') }}</span><FieldHelp
              :text="t('dashboards.advancedJsonHelp')"
            />
          </div>
          <CodeEditor
            v-model="jsonDocument"
            :label="t('dashboards.dashboardJson')"
            :disabled="busy"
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
          <UAccordion
            v-if="!isNew && original && canWrite"
            :items="[{ label: t('dashboards.removeDashboard'), value: 'remove' }]"
          >
            <template #body>
              <p class="mb-space-md text-sm text-muted">
                {{ t('dashboards.removeDashboardHelp') }}
              </p>
              <UButton
                :label="t('dashboards.removeDashboard')"
                icon="i-lucide-trash-2"
                color="error"
                variant="soft"
                :disabled="busy"
                @click="removeOpen = true"
              />
            </template>
          </UAccordion>
        </template>
      </div>
    </template>
    <template #footer>
      <UButton
        v-if="settingsTab !== 'json'"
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
