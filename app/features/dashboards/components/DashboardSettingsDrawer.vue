<script setup lang="ts">
import { formatDateTime } from '~/shared/utils/date-time'

import type { DashboardVariable } from '#shared/domain/variable'

const { data: sources } = useDataSources()
const { canDeleteDashboard } = useAccessPermissions()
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
      label: 'Variable: ' + (variable.label || variable.name),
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
    title="Dashboard settings"
    :ui="{ content: 'sm:max-w-modal' }"
  >
    <template #body>
      <UTabs
        v-model="settingsTab"
        :content="false"
        :items="[{ label: 'General', value: 'general' }, { label: 'Variables', value: 'variables' }, { label: 'Versions', value: 'versions' }, { label: 'JSON', value: 'json' }]"
      />
      <div class="mt-space-lg space-y-space-lg">
        <template v-if="settingsTab === 'general'">
          <UFormField
            label="Dashboard name"
            required
          >
            <UInput
              v-model="draft.name"
              placeholder="Application metrics"
              class="w-full"
            />
          </UFormField>
          <UFormField label="Description">
            <UTextarea
              v-model="draft.description"
              placeholder="Describe this dashboard and its metrics"
              :rows="3"
              class="w-full"
            />
          </UFormField>
          <UFormField label="Folder">
            <USelect
              placeholder="Select a folder"
              :model-value="draft.folder ? 'folder:' + draft.folder : '@general'"
              :items="[{ label: 'General', value: '@general' }, ...[...new Set([...folders.map(item => item.name), ...(draft.folder ? [draft.folder] : [])])].map(name => ({ label: name, value: 'folder:' + name }))]"
              class="w-full"
              @update:model-value="draft.folder = $event === '@general' ? '' : $event.slice(7)"
            />
          </UFormField>
          <UButton
            size="sm"
            label="Use current range as default"
            icon="i-lucide-clock-3"
            color="neutral"
            variant="soft"
            @click="draft.range = range; toast.add({ title: 'Default time range updated', description: 'Save the dashboard to use this range when it opens.' })"
          />
          <div
            v-if="!isNew && original && canDeleteDashboard(original)"
            class="border-t border-default pt-space-lg"
          >
            <UButton
              size="sm"
              label="Remove dashboard"
              icon="i-lucide-trash-2"
              color="error"
              variant="soft"
              @click="removeOpen = true"
            />
          </div>
        </template>
        <template v-else-if="settingsTab === 'variables'">
          <p class="text-sm leading-relaxed text-muted">
            Use <code class="text-primary">$variableName</code> in panel queries.
          </p>
          <UCard
            v-for="(variable, index) in draft.variables"
            :key="index"
            :ui="{ body: 'space-y-space-md' }"
          >
            <div class="flex items-start gap-space-sm">
              <UFormField
                label="Name"
                class="flex-fill"
              >
                <UInput
                  v-model="variable.name"
                  placeholder="instance"
                  class="w-full"
                />
              </UFormField><UButton
                size="sm"
                icon="i-lucide-trash-2"
                aria-label="Remove variable"
                color="error"
                variant="ghost"
                @click="draft.variables?.splice(index, 1)"
              />
            </div>
            <UFormField label="Display label">
              <UInput
                v-model="variable.label"
                placeholder="Instance"
                class="w-full"
              />
            </UFormField>
            <UFormField label="Variable type">
              <USelect
                placeholder="Select variable type"
                :model-value="variable.type ?? 'custom'"
                :items="[...variableTypes]"
                class="w-full"
                @update:model-value="variable.type = $event"
              />
            </UFormField>
            <template v-if="variable.type === 'query'">
              <UFormField label="Data source">
                <USelect
                  placeholder="Select a data source"
                  :model-value="variableSource(variable)"
                  :items="variableSourceItems"
                  class="w-full"
                  @update:model-value="setVariableSource(variable, $event)"
                />
              </UFormField>
              <UFormField label="Variable query">
                <UTextarea
                  v-model="variable.query"
                  :rows="5"
                  class="w-full font-mono"
                  placeholder="buckets() or a metadata query returning one column"
                />
              </UFormField>
            </template>
            <div class="flex gap-space-lg">
              <UCheckbox
                v-model="variable.multi"
                :disabled="variable.type === 'datasource'"
                label="Allow multiple values"
              /><UCheckbox
                v-model="variable.includeAll"
                :disabled="variable.type === 'datasource'"
                label="Include All option"
              />
            </div>
            <UFormField
              v-if="variable.type !== 'query' && variable.type !== 'datasource'"
              label="Values"
              hint="Comma separated"
            >
              <UInput
                placeholder="api-01, api-02"
                :model-value="variable.values.join(', ')"
                class="w-full"
                @change="updateVariable(variable, ($event.target as HTMLInputElement).value)"
              />
            </UFormField>
            <UFormField label="Default value">
              <USelect
                v-model="variable.current"
                placeholder="Select a default value"
                :items="variable.values"
                class="w-full"
              />
            </UFormField>
          </UCard>
          <UButton
            size="sm"
            label="Add variable"
            icon="i-lucide-plus"
            color="neutral"
            variant="soft"
            :disabled="(draft.variables?.length ?? 0) >= 20"
            @click="addVariable"
          />
        </template>
        <template v-else-if="settingsTab === 'versions'">
          <p class="text-sm text-muted">
            Each save creates a version. Restore a previous version into the editor, review it, and
            save.
          </p>
          <USkeleton
            v-if="versionLoading"
            class="h-compact"
          />
          <UEmpty
            v-else-if="!versions.length"
            title="No previous versions"
            description="Version history starts after the next dashboard update."
            size="sm"
          />
          <div
            v-for="version in versions"
            :key="version.id"
            class="flex items-center justify-between gap-space-md border-b border-default pb-space-md"
          >
            <div>
              <p class="text-sm font-medium">
                Version {{ version.snapshot.revision || 1 }}
              </p><p class="mt-space-xs text-xs text-muted">
                {{ formatDateTime(version.updatedAt) }}
              </p>
            </div>
            <UButton
              size="sm"
              label="Restore"
              color="neutral"
              variant="soft"
              @click="draft = cloneValue({ ...version.snapshot, revision: original?.revision ?? 1 }); settings = false; editing = true"
            />
          </div>
        </template>
        <template v-else>
          <UTextarea
            v-model="jsonDocument"
            placeholder="Paste dashboard JSON here"
            class="w-full font-mono"
            :rows="24"
            aria-label="Dashboard JSON"
          />
          <div class="flex min-w-none flex-wrap items-center gap-space-sm">
            <UButton
              size="sm"
              label="Apply JSON to draft"
              @click="applyJson"
            /><UButton
              size="sm"
              label="Download JSON"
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
        label="Save dashboard"
        :disabled="isNew && !hasDataSources"
        icon="i-lucide-save"
        :loading="busy"
        @click="save"
      /><UButton
        size="sm"
        label="Close"
        color="neutral"
        variant="ghost"
        @click="settings = false"
      />
    </template>
  </USlideover>
</template>
