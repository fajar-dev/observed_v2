<script setup lang="ts">
import { languages, dataSourceSchema } from '#shared/domain/data-source'

const { t } = useLocalization()

const management = useDataSourceManagement()
const form = toRef(management, 'form')
const {
  busy, error, open, editing, clearSecret, save
} = management
const languageOptions = computed(() =>
  languages.map(value => ({
    label:
      value === 'flux' ? t('dataSources.fluxInfluxdb2X') : t('dataSources.influxqlCompatibleApi'),
    value
  }))
)
useErrorToast(() => (open.value ? error.value : ''))
</script>

<template>
  <FormDialog
    v-model:open="open"
    :title="editing ? t('dataSources.editDataSource') : t('dataSources.addDataSource')"
    :save-label="t('common.saveDataSource')"
    :schema="dataSourceSchema"
    :state="form"
    :busy="busy"
    @save="save"
  >
    <UFormField
      name="name"
      :label="t('dataSources.name')"
      required
    >
      <UInput
        v-model="form.name"
        class="w-full"
        :placeholder="t('dataSources.sensorDataExample')"
      />
    </UFormField>
    <UFormField
      name="url"
      label="URL"
      required
    >
      <UInput
        v-model="form.url"
        class="w-full"
        placeholder="http://localhost:8086"
      />
    </UFormField>
    <UFormField
      name="queryLanguage"
      :label="t('dataSources.queryLanguage')"
    >
      <USelect
        v-model="form.queryLanguage"
        :placeholder="t('common.selectQueryLanguage')"
        :items="languageOptions"
        class="w-full"
      />
    </UFormField>
    <FormFieldGrid
      class="gap-space-lg"
      :class="form.queryLanguage === 'flux' ? 'sm:grid-cols-pair' : undefined"
    >
      <UFormField
        v-if="form.queryLanguage === 'flux'"
        name="organization"
        :label="t('dataSources.organization')"
        required
      >
        <UInput
          v-model="form.organization"
          :placeholder="t('dataSources.yourInfluxdbOrganization')"
          class="w-full"
        />
      </UFormField>
      <UFormField
        name="database"
        :label="form.queryLanguage === 'flux' ? t('dataSources.defaultBucket') : t('dataSources.database')"
        required
      >
        <UInput
          v-model="form.database"
          :placeholder="t('common.metrics')"
          class="w-full"
        />
      </UFormField>
    </FormFieldGrid>
    <section class="space-y-space-md border-t border-default pt-space-lg">
      <h2 class="text-sm font-semibold text-highlighted">
        {{ t('dataSources.authentication') }}
      </h2>
      <UFormField
        v-if="form.queryLanguage === 'influxql'"
        name="username"
        :label="t('dataSources.username')"
        help="Leave blank to use token authentication."
      >
        <UInput
          v-model="form.username"
          :placeholder="t('dataSources.influxdbUsername')"
          class="w-full"
          autocomplete="off"
        />
      </UFormField>
      <UFormField
        name="secret"
        :label="form.queryLanguage === 'influxql' && form.username ? t('dataSources.password') : t('dataSources.apiToken')"
        :hint="editing?.hasSecret ? 'Saved credential' : undefined"
      >
        <PasswordInput
          v-model="form.secret"
          :placeholder="editing?.hasSecret ? t('dataSources.leaveBlankToKeepSavedCredential') : t('dataSources.enterApiTokenOrPassword')"
          class="w-full"
          autocomplete="new-password"
          :disabled="clearSecret"
        />
      </UFormField>
      <UCheckbox
        v-if="editing?.hasSecret"
        v-model="clearSecret"
        :label="t('dataSources.removeSavedCredential')"
      />
    </section>
  </FormDialog>
</template>
