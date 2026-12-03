<script setup lang="ts">
import { durationLabel } from '#shared/utils/data-availability'
import { defaultPanelOptions } from '#shared/domain/panel'

const {
  busy,
  error,
  open,
  editing,
  preview,
  previewLoading,
  form,
  source,
  sourceOptions,
  operators,
  save,
  previewCondition,
  alertRuleSchema,
  ranges
} = useAlertRules()
const previewOptions = defaultPanelOptions()
const previewLabel = computed(() => {
  const value = preview.value

  if (!value) {
    return ''
  }

  if (form.condition === 'no_data') {
    return (
      value.state
      + ' · '
      + (value.value === null ? 'No readings' : 'Data age ' + durationLabel(value.value))
    )
  }

  return value.state + (value.value !== null ? ' · ' + value.value : '')
})
const previewResults = computed(() =>
  preview.value?.queryResult ? [preview.value.queryResult] : []
)
const previewColor = computed(
  () =>
    (
      ({
        firing: 'error',
        normal: 'success',
        no_data: 'warning',
        error: 'error',
        pending: 'warning'
      }) as const
    )[preview.value?.state ?? 'pending']
)
useErrorToast(() => (open.value ? error.value : ''), 'Alert rule could not be saved')

useNotice(() =>
  open.value && preview.value?.message
    ? {
        title: 'Alert condition preview',
        description: preview.value.message,
        color: previewColor.value
      }
    : undefined
)
</script>

<template>
  <UModal
    v-model:open="open"
    fullscreen
    :title="editing ? 'Edit alert rule' : 'New alert rule'"
    description="Query InfluxDB data and preview an alert condition. In-app alerts are automatic; Email is optional."
    :close="false"
    :dismissible="!busy"
    :ui="{ content: 'rounded-none', header: 'hidden', body: 'flex min-h-none flex-col p-none sm:p-none' }"
  >
    <template #body>
      <UForm
        :schema="alertRuleSchema"
        :state="form"
        class="flex min-h-none flex-fill flex-col"
        @submit="save"
      >
        <header
          class="flex shrink-none flex-wrap items-center justify-between gap-space-md border-b border-default bg-default px-space-lg py-space-md"
        >
          <h1 class="min-w-none flex-fill truncate text-sm font-semibold text-highlighted">
            {{ editing ? 'Edit alert rule' : 'New alert rule' }}
          </h1>
          <div class="flex min-w-none flex-wrap items-center gap-space-sm">
            <UButton
              size="sm"
              label="Cancel"
              color="neutral"
              variant="ghost"
              :disabled="busy"
              @click="open = false"
            />
            <UButton
              size="sm"
              label="Save rule"
              icon="i-lucide-save"
              type="submit"
              :loading="busy"
              :disabled="previewLoading"
            />
          </div>
        </header>
        <div class="grid min-h-none flex-fill overflow-y-auto bg-muted lg:grid-cols-editor">
          <div class="min-w-none">
            <div class="border-b border-default p-space-lg">
              <div
                class="rounded-lg border border-muted bg-default shadow-card flex h-placeholder flex-col p-space-lg"
              >
                <div
                  class="flex min-w-none flex-wrap items-center gap-space-sm mb-space-md justify-between"
                >
                  <h2 class="text-sm font-semibold text-highlighted">
                    Query preview
                  </h2>
                  <UBadge
                    v-if="preview"
                    :label="previewLabel"
                    :color="previewColor"
                    variant="soft"
                  />
                  <span
                    v-else
                    class="text-xs text-muted"
                  >Run a preview to inspect your data</span>
                </div>
                <div class="min-h-none flex-fill">
                  <USkeleton
                    v-if="previewLoading"
                    class="h-full w-full"
                  />
                  <UEmpty
                    v-else-if="preview && form.condition === 'no_data' && !preview.queryResult.rows.length"
                    size="sm"
                    title="No readings"
                    description="No readings were returned during the check window."
                    class="h-full"
                  />
                  <QueryVisualization
                    v-else
                    :results="previewResults"
                    type="line"
                    :options="previewOptions"
                    compact
                  />
                </div>
              </div>
            </div>
            <div class="space-y-space-lg bg-default p-space-lg">
              <div
                class="flex flex-col items-stretch gap-space-md sm:flex-row sm:items-end sm:justify-between"
              >
                <div
                  class="flex min-w-none flex-wrap items-center gap-space-sm min-w-none sm:flex-fill"
                >
                  <UFormField
                    name="dataSourceId"
                    label="Data source"
                    class="w-full sm:w-field"
                  >
                    <USelect
                      v-model="form.dataSourceId"
                      placeholder="Select a data source"
                      :items="sourceOptions"
                      class="w-full"
                    />
                  </UFormField>
                  <UFormField
                    v-if="form.condition !== 'no_data'"
                    name="range"
                    label="Query time range"
                    class="w-full sm:w-auto"
                  >
                    <USelect
                      v-model="form.range"
                      placeholder="Select a time range"
                      :items="[...ranges]"
                      class="w-full"
                    />
                  </UFormField>
                </div>
                <UButton
                  size="sm"
                  label="Preview condition"
                  icon="i-lucide-play"
                  class="w-full sm:w-auto"
                  :loading="previewLoading"
                  :disabled="!form.query.trim() || !form.dataSourceId"
                  @click="previewCondition"
                />
              </div>
              <ContentPanel title="Query">
                <UFormField
                  name="query"
                  class="p-space-lg"
                >
                  <QueryEditor
                    v-model="form.query"
                    :source="source"
                    :range="form.range"
                    builder
                    @run="previewCondition"
                  />
                </UFormField>
              </ContentPanel>
              <ContentPanel title="Alert condition">
                <div class="space-y-space-md p-space-lg">
                  <UFormField
                    label="Alert type"
                    name="condition"
                  >
                    <USelect
                      v-model="form.condition"
                      :items="[{ label: 'Threshold', value: 'threshold' }, { label: 'No data', value: 'no_data' }]"
                      placeholder="Select an alert type"
                      class="w-full sm:w-field"
                    />
                  </UFormField>
                  <div
                    v-if="form.condition === 'no_data'"
                    class="grid gap-space-md sm:grid-cols-pair"
                  >
                    <UFormField
                      label="No data for (seconds)"
                      name="noDataFor"
                      required
                    >
                      <UInput
                        v-model.number="form.noDataFor"
                        type="number"
                        :min="30"
                        :max="2592000"
                        placeholder="300"
                        class="w-full"
                      />
                    </UFormField>
                    <UFormField
                      label="Timestamp field"
                      name="timestampField"
                    >
                      <UInput
                        v-model="form.timestampField"
                        placeholder="Auto: _time, time, timestamp"
                        class="w-full"
                      />
                    </UFormField>
                    <UFormField
                      label="Reading field"
                      name="field"
                    >
                      <UInput
                        v-model="form.field"
                        placeholder="Auto: numeric values"
                        class="w-full"
                      />
                    </UFormField>
                    <p class="self-end text-xs text-muted">
                      Use time macros and original sample timestamps. Query errors do not count as
                      missing data.
                    </p>
                  </div>
                  <div
                    v-else
                    class="grid gap-space-md sm:grid-cols-pair xl:grid-cols-quartet"
                  >
                    <UFormField
                      name="field"
                      label="Numeric field"
                    >
                      <UInput
                        v-model="form.field"
                        placeholder="Auto"
                        class="w-full"
                      />
                    </UFormField>
                    <UFormField
                      name="reducer"
                      label="Reduce"
                    >
                      <USelect
                        v-model="form.reducer"
                        placeholder="Select a calculation"
                        :items="['last', 'mean', 'min', 'max']"
                        class="w-full"
                      />
                    </UFormField>
                    <UFormField
                      name="operator"
                      label="Condition"
                    >
                      <USelect
                        v-model="form.operator"
                        placeholder="Select a condition"
                        :items="operators"
                        class="w-full"
                      />
                    </UFormField>
                    <UFormField
                      name="threshold"
                      label="Threshold"
                    >
                      <UInput
                        v-model.number="form.threshold"
                        placeholder="e.g. 0.5"
                        type="number"
                        step="any"
                        class="w-full"
                      />
                    </UFormField>
                  </div>
                </div>
              </ContentPanel>
              <p class="text-xs text-muted">
                Preview does not send notifications.
              </p>
            </div>
          </div>
          <AlertRuleSettings />
        </div>
      </UForm>
    </template>
  </UModal>
</template>
