<script setup lang="ts">
const { t, localizeChoices } = useLocalization()
const { form, operators } = useAlertRules()
</script>

<template>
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
    <FormFieldGrid
      v-if="form.condition === 'no_data'"
      class="gap-space-md sm:grid-cols-pair"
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
    </FormFieldGrid>
    <FormFieldGrid
      v-else
      class="gap-space-md sm:grid-cols-pair xl:grid-cols-quartet"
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
    </FormFieldGrid>
    <p
      v-if="form.condition === 'no_data'"
      class="text-xs text-muted"
    >
      {{ t('alerts.useTimeMacrosAndOriginalSampleTimestampsQueryErrorsDoNotCountAs') }}
    </p>
  </div>
</template>
