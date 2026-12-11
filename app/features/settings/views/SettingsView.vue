<script setup lang="ts">
const { t } = useLocalization()
const section = useSettingsNavigation()
const sources = useTemplateRef('sources')
const hooks = useTemplateRef('hooks')
usePageSeo(
  () => t('common.settings'),
  () => t('settings.description')
)
const tabs = computed(() => [
  {
    label: t('settings.dataSources'),
    value: 'data-sources',
    icon: 'i-lucide-database'
  },
  {
    label: t('settings.alertHooks'),
    value: 'alert-hooks',
    icon: 'i-lucide-webhook'
  },
  {
    label: t('settings.authentication'),
    value: 'auth',
    icon: 'i-lucide-key-round'
  },
  {
    label: t('activity.title'),
    value: 'activity-log',
    icon: 'i-lucide-history'
  }
])
</script>

<template>
  <ApplicationPage
    :title="t('common.settings')"
    :description="t('settings.description')"
    icon="i-lucide-settings-2"
  >
    <template #actions>
      <UButton
        v-if="section === 'data-sources'"
        :label="t('settings.addDataSource')"
        icon="i-lucide-plus"
        size="sm"
        @click="sources?.create()"
      />
      <UButton
        v-else-if="section === 'alert-hooks'"
        :label="t('settings.addAlertHook')"
        icon="i-lucide-plus"
        size="sm"
        @click="hooks?.create()"
      />
    </template>
    <UTabs
      v-model="section"
      :items="tabs"
      :content="false"
    />
    <LazyDataSourceSettings
      v-if="section === 'data-sources'"
      ref="sources"
    />
    <LazyAlertHooks
      v-else-if="section === 'alert-hooks'"
      ref="hooks"
    />
    <LazyAuthSettings v-else-if="section === 'auth'" />
    <LazyActivityLogSettings v-else />
  </ApplicationPage>
</template>
