<script setup lang="ts">
const { sourcesError, importer } = useDashboardLibrary()
const {
  busy,
  error,
  open,
  json,
  dataSourceId,
  diagnostics,
  mappingIssues,
  checking,
  preview,
  sourceOptions,
  readFile,
  inspect,
  checkImport,
  importDashboard
} = importer
useErrorToast(
  () => (open.value ? error.value || sourcesError.value : ''),
  'Dashboard import failed'
)
</script>

<template>
  <UModal
    v-model:open="open"
    title="Import dashboard"
    :ui="{ content: 'sm:max-w-modal' }"
    :dismissible="!busy"
  >
    <template #body>
      <div class="space-y-space-lg">
        <div class="space-y-space-sm">
          <UFormField label="JSON file">
            <UInput
              placeholder="Choose a dashboard JSON file"
              class="w-full"
              :disabled="busy || checking"
              type="file"
              accept=".json,application/json"
              @change="readFile"
            />
          </UFormField>
          <UFormField label="Dashboard JSON">
            <UTextarea
              v-model="json"
              :disabled="busy || checking"
              placeholder="Paste dashboard JSON here"
              :rows="5"
              class="w-full font-mono"
            />
          </UFormField>
        </div>
        <UFormField label="Default data source">
          <USelect
            v-model="dataSourceId"
            :disabled="busy || checking"
            placeholder="Select a default data source"
            :items="sourceOptions"
            class="w-full"
          />
        </UFormField>
        <div
          v-if="preview"
          class="space-y-space-lg rounded-md border border-default p-space-lg"
        >
          <UFormField label="Dashboard name">
            <UInput
              v-model="preview.dashboard.name"
              :disabled="busy || checking"
              placeholder="Dashboard name"
              class="w-full"
            />
          </UFormField>
          <p class="text-sm text-muted">
            {{ preview.dashboard.panels.length }} panels ·
            {{ preview.dashboard.variables?.length ?? 0 }} variables
          </p>
          <p
            v-for="warning in preview.warnings"
            :key="warning"
            class="text-xs leading-normal text-warning"
          >
            {{ warning }}
          </p>
          <UButton
            size="sm"
            label="Test dashboard queries"
            icon="i-lucide-stethoscope"
            color="neutral"
            variant="outline"
            :loading="checking"
            :disabled="busy"
            @click="checkImport"
          />
          <div
            v-if="diagnostics"
            class="space-y-space-sm"
          >
            <p class="text-xs text-muted">
              {{ diagnostics.panels.filter(panel => panel.status === 'ready').length }} ready ·
              {{ diagnostics.panels.filter(panel => panel.status === 'empty').length }} empty ·
              {{ diagnostics.panels.filter(panel => ['error', 'unconfigured'].includes(panel.status)).length }}
              errors
            </p>
            <p
              v-for="panel in diagnostics.panels.filter(panel => ['error', 'unconfigured', 'empty'].includes(panel.status))"
              :key="panel.id"
              class="text-xs text-muted"
            >
              {{ panel.title }} · {{ panel.message }}
            </p>
          </div>
          <p
            v-for="(message, name) in diagnostics?.variables.errors ?? {}"
            :key="name"
            class="text-xs text-error"
          >
            Variable "{{ name }}": {{ message }}
          </p>
          <div class="space-y-space-sm">
            <p
              v-for="issue in mappingIssues.slice(0, 6)"
              :key="issue"
              class="text-xs text-muted"
            >
              {{ issue }}
            </p>
          </div>
          <DashboardImportSources
            v-model="preview.dashboard"
            :disabled="busy || checking"
          />
        </div>
        <div class="flex justify-end gap-space-sm">
          <UButton
            size="sm"
            label="Cancel"
            color="neutral"
            variant="outline"
            :disabled="busy"
            @click="open = false"
          />
          <UButton
            v-if="preview"
            size="sm"
            label="Import dashboard"
            :loading="busy"
            :disabled="checking || mappingIssues.length > 0"
            @click="importDashboard"
          />
          <UButton
            v-else
            size="sm"
            label="Preview import"
            :loading="busy"
            @click="inspect"
          />
        </div>
      </div>
    </template>
  </UModal>
</template>
