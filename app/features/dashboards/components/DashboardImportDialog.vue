<script setup lang="ts">
const { t } = useLocalization()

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
  readingFile,
  inspect,
  checkImport,
  importDashboard
} = importer
const method = ref('upload')
const file = shallowRef<File | null>(null)
watch(open, (value) => {
  if (value && !json.value) {
    file.value = null
  }
})

function paste(value: string) {
  file.value = null
  json.value = value
}

useErrorToast(
  () => (open.value ? error.value || sourcesError.value : ''),
  () => t('dashboards.dashboardImportFailed')
)
</script>

<template>
  <UModal
    v-model:open="open"
    :title="t('dashboards.importDashboard')"
    :ui="{ content: 'sm:max-w-modal' }"
    :dismissible="!busy"
  >
    <template #body>
      <div class="space-y-space-lg">
        <UTabs
          v-model="method"
          :items="[{ label: t('dashboards.upload'), value: 'upload', icon: 'i-lucide-upload', disabled: busy || checking || readingFile }, { label: t('dashboards.paste'), value: 'paste', icon: 'i-lucide-code', disabled: busy || checking || readingFile }]"
          :unmount-on-hide="false"
          class="w-full"
        >
          <template #content="{ item }">
            <UFormField
              v-if="item.value === 'upload'"
              :label="t('dashboards.jsonFile')"
              class="pt-space-md"
            >
              <UFileUpload
                v-model="file"
                :label="t('dashboards.chooseADashboardJsonFile')"
                :description="t('dashboards.jsonUploadHelp')"
                icon="i-lucide-file-json"
                accept=".json,application/json"
                layout="list"
                :disabled="busy || checking || readingFile"
                :file-image="false"
                class="min-h-placeholder w-full"
                @update:model-value="readFile"
                @reject="error = t('dashboards.jsonFileRequired')"
              />
            </UFormField>
            <UFormField
              v-else
              :label="t('dashboards.dashboardJson')"
              class="pt-space-md"
            >
              <JsonCodeEditor
                :model-value="json"
                :label="t('dashboards.dashboardJson')"
                :placeholder="t('dashboards.pasteDashboardJsonHere')"
                :disabled="busy || checking || readingFile"
                @update:model-value="paste"
              />
            </UFormField>
          </template>
        </UTabs>
        <UFormField :label="t('dashboards.defaultDataSource')">
          <USelect
            v-model="dataSourceId"
            :disabled="busy || checking"
            :placeholder="t('common.selectADefaultDataSource')"
            :items="sourceOptions"
            class="w-full"
          />
        </UFormField>
        <div
          v-if="preview"
          class="space-y-space-lg rounded-md bg-muted p-space-lg"
        >
          <UFormField :label="t('dashboards.dashboardName')">
            <UInput
              v-model="preview.dashboard.name"
              :disabled="busy || checking"
              :placeholder="t('dashboards.dashboardName')"
              class="w-full"
            />
          </UFormField>
          <p class="text-sm text-muted">
            {{ preview.dashboard.panels.length }} {{ t('common.panelCountSuffix') }}
            {{ preview.dashboard.variables?.length ?? 0 }} {{ t('common.variables') }}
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
            :label="t('dashboards.testDashboardQueries')"
            icon="i-lucide-stethoscope"
            color="neutral"
            variant="soft"
            :loading="checking"
            :disabled="busy"
            @click="checkImport"
          />
          <div
            v-if="diagnostics"
            class="space-y-space-sm"
          >
            <p class="text-xs text-muted">
              {{ diagnostics.panels.filter(panel => panel.status === 'ready').length }}
              {{ t('common.ready') }}
              {{ diagnostics.panels.filter(panel => panel.status === 'empty').length }}
              {{ t('common.empty') }}
              {{ diagnostics.panels.filter(panel => ['error', 'unconfigured'].includes(panel.status)).length }}
              {{ t('common.errors') }}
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
            {{ t('dashboards.variable') }}{{ name }}": {{ message }}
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
            :label="t('dashboards.cancel')"
            color="neutral"
            variant="ghost"
            :disabled="busy"
            @click="open = false"
          />
          <UButton
            v-if="preview"
            size="sm"
            :label="t('dashboards.importDashboard')"
            :loading="busy"
            :disabled="checking || mappingIssues.length > 0"
            @click="importDashboard"
          />
          <UButton
            v-else
            size="sm"
            :label="t('dashboards.previewImport')"
            :loading="busy || readingFile"
            :disabled="readingFile"
            @click="inspect"
          />
        </div>
      </div>
    </template>
  </UModal>
</template>
