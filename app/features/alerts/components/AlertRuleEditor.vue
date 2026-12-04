<script setup lang="ts">
import { durationLabel } from '#shared/utils/data-availability'
import { defaultPanelOptions } from '#shared/domain/panel'

const localizedSchema = useLocalizedSchema()
const { t, localizeChoices, localizeOptions } = useLocalization()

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
      + (value.value === null
        ? t('alerts.noReadings')
        : t('alerts.dataAge') + durationLabel(value.value))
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
useErrorToast(
  () => (open.value ? error.value : ''),
  () => t('alerts.alertRuleCouldNotBeSaved')
)

useNotice(() =>
  open.value && preview.value?.message
    ? {
        get title() {
          return t('alerts.alertConditionPreview')
        },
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
    :title="editing ? t('alerts.editAlertRule') : t('alerts.newAlertRule')"
    :description="t('alerts.queryInfluxdbDataAndPreviewAnAlertConditionInAppAlertsAreAutomatic')"
    :close="false"
    :dismissible="!busy"
    :ui="{ content: 'rounded-none', header: 'hidden', body: 'flex min-h-none flex-col p-none sm:p-none' }"
  >
    <template #body>
      <UForm
        novalidate
        :schema="localizedSchema(alertRuleSchema)"
        :state="form"
        class="flex min-h-none flex-fill flex-col"
        @submit="save"
      >
        <header
          class="flex shrink-none flex-wrap items-center justify-between gap-space-md border-b border-default bg-default px-space-lg py-space-md"
        >
          <h1 class="min-w-none flex-fill truncate text-sm font-semibold text-highlighted">
            {{ editing ? t('alerts.editAlertRule') : t('alerts.newAlertRule') }}
          </h1>
          <div class="flex min-w-none flex-wrap items-center gap-space-sm">
            <UButton
              size="sm"
              :label="t('alerts.cancel')"
              color="neutral"
              variant="ghost"
              :disabled="busy"
              @click="open = false"
            />
            <UButton
              size="sm"
              :label="t('alerts.saveRule')"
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
                    {{ t('alerts.queryPreview') }}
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
                  >{{ t('alerts.runAPreviewToInspectYourData') }}</span>
                </div>
                <div class="min-h-none flex-fill">
                  <USkeleton
                    v-if="previewLoading"
                    class="h-full w-full"
                  />
                  <UEmpty
                    v-else-if="preview && form.condition === 'no_data' && !preview.queryResult.rows.length"
                    size="sm"
                    :title="t('alerts.noReadings')"
                    :description="t('alerts.noReadingsWereReturnedDuringTheCheckWindow')"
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
                    :label="t('alerts.dataSource')"
                    class="w-full sm:w-field"
                  >
                    <USelect
                      v-model="form.dataSourceId"
                      :placeholder="t('common.selectADataSource')"
                      :items="sourceOptions"
                      class="w-full"
                    />
                  </UFormField>
                  <UFormField
                    v-if="form.condition !== 'no_data'"
                    name="range"
                    :label="t('alerts.queryTimeRange')"
                    class="w-full sm:w-auto"
                  >
                    <USelect
                      v-model="form.range"
                      :placeholder="t('common.selectATimeRange')"
                      :items="localizeOptions(ranges)"
                      class="w-full"
                    />
                  </UFormField>
                </div>
                <UButton
                  size="sm"
                  :label="t('alerts.previewCondition')"
                  icon="i-lucide-play"
                  class="w-full sm:w-auto"
                  :loading="previewLoading"
                  :disabled="!form.query.trim() || !form.dataSourceId"
                  @click="previewCondition"
                />
              </div>
              <ContentPanel :title="t('alerts.query')">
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
              <ContentPanel :title="t('alerts.alertCondition')">
                <div class="space-y-space-md p-space-lg">
                  <UFormField
                    :label="t('alerts.alertType')"
                    name="condition"
                  >
                    <USelect
                      v-model="form.condition"
                      :items="[{ label: t('alerts.threshold'), value: 'threshold' }, { label: t('alerts.noData'), value: 'no_data' }]"
                      :placeholder="t('common.selectAnAlertType')"
                      class="w-full sm:w-field"
                    />
                  </UFormField>
                  <div
                    v-if="form.condition === 'no_data'"
                    class="grid gap-space-md sm:grid-cols-pair"
                  >
                    <UFormField
                      :label="t('alerts.noDataForSeconds')"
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
                      :label="t('alerts.timestampField')"
                      name="timestampField"
                    >
                      <UInput
                        v-model="form.timestampField"
                        :placeholder="t('alerts.autoTimeTimeTimestamp')"
                        class="w-full"
                      />
                    </UFormField>
                    <UFormField
                      :label="t('alerts.readingField')"
                      name="field"
                    >
                      <UInput
                        v-model="form.field"
                        :placeholder="t('alerts.autoNumericValues')"
                        class="w-full"
                      />
                    </UFormField>
                    <p class="self-end text-xs text-muted">
                      {{ t('alerts.useTimeMacrosAndOriginalSampleTimestampsQueryErrorsDoNotCountAs') }}
                    </p>
                  </div>
                  <div
                    v-else
                    class="grid gap-space-md sm:grid-cols-pair xl:grid-cols-quartet"
                  >
                    <UFormField
                      name="field"
                      :label="t('alerts.numericField')"
                    >
                      <UInput
                        v-model="form.field"
                        :placeholder="t('alerts.auto')"
                        class="w-full"
                      />
                    </UFormField>
                    <UFormField
                      name="reducer"
                      :label="t('alerts.reduce')"
                    >
                      <USelect
                        v-model="form.reducer"
                        :placeholder="t('common.selectACalculation')"
                        :items="localizeChoices(['last', 'mean', 'min', 'max'])"
                        class="w-full"
                      />
                    </UFormField>
                    <UFormField
                      name="operator"
                      :label="t('alerts.condition')"
                    >
                      <USelect
                        v-model="form.operator"
                        :placeholder="t('common.selectACondition')"
                        :items="operators"
                        class="w-full"
                      />
                    </UFormField>
                    <UFormField
                      name="threshold"
                      :label="t('alerts.threshold')"
                    >
                      <UInput
                        v-model.number="form.threshold"
                        :placeholder="t('common.eG05')"
                        type="number"
                        step="any"
                        class="w-full"
                      />
                    </UFormField>
                  </div>
                </div>
              </ContentPanel>
              <p class="text-xs text-muted">
                {{ t('alerts.previewDoesNotSendNotifications') }}
              </p>
            </div>
          </div>
          <AlertRuleSettings />
        </div>
      </UForm>
    </template>
  </UModal>
</template>
