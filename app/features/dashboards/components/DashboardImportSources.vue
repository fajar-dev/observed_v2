<script setup lang="ts">
import { panelUsesQueries } from '#shared/domain/panel'
import type { DashboardDefinition } from '#shared/domain/dashboard'
import type { Panel } from '#shared/domain/panel'
import type { DashboardVariable } from '#shared/domain/variable'

const { t } = useLocalization()

const dashboard = defineModel<DashboardDefinition>({ required: true })
defineProps<{ disabled?: boolean }>()
const editableQueries = new Set(
  dashboard.value.panels.filter(panel => !panel.query.trim()).map(panel => panel.id)
)
const variables = computed(() => dashboard.value.variables ?? [])
const localItems = computed(() => [
  {
    label: 'Select a data source',
    value: '@none'
  }
])
const items = computed(() => [
  ...localItems.value,
  ...variables.value
    .filter(variable => variable.type === 'datasource')
    .map(variable => ({
      label: t('dashboards.variablePrefix') + (variable.label || variable.name),
      value: 'variable:' + variable.name
    }))
])

function choice(value: {
  dataSourceId?: string | null
  dataSourceVariable?: string | null
}) {
  return value.dataSourceVariable
    ? 'variable:' + value.dataSourceVariable
    : (value.dataSourceId ?? '@none')
}

function assign(value: Panel | DashboardVariable, selection: string) {
  if (selection.startsWith('variable:')) {
    value.dataSourceVariable = selection.slice('variable:'.length)
    value.dataSourceId = null
  } else {
    value.dataSourceVariable = 'type' in value && value.type === 'query' ? null : undefined
    value.dataSourceId = selection === '@none' ? null : selection
  }
}
</script>

<template>
  <div class="space-y-space-lg">
    <section
      v-if="variables.length"
      class="space-y-space-md"
    >
      <h3 class="text-sm font-semibold text-highlighted">
        {{ t('dashboards.variableSources') }}
      </h3>
      <div
        v-for="variable in variables.filter(item => ['datasource', 'query'].includes(item.type ?? ''))"
        :key="variable.name"
        class="space-y-space-sm rounded-md bg-muted p-space-md"
      >
        <UFormField :label="t('dashboards.sourceForVariable') + variable.name">
          <ResourceSelect
            v-if="variable.type === 'datasource'"
            path="data-sources"
            :model-value="variable.current || '@none'"
            :extra-items="localItems"
            :disabled="disabled"
            :aria-label="t('dashboards.sourceForVariable') + variable.name"
            :placeholder="t('common.selectADataSource')"
            class="w-full"
            @update:model-value="variable.current = $event === '@none' ? '' : $event"
          />
          <ResourceSelect
            v-else
            path="data-sources"
            :model-value="choice(variable)"
            :extra-items="items"
            :disabled="disabled"
            :aria-label="t('dashboards.sourceForVariable') + variable.name"
            :placeholder="t('common.selectASourceOrVariable')"
            class="w-full"
            @update:model-value="assign(variable, $event)"
          />
        </UFormField>
        <UFormField
          v-if="variable.type === 'query'"
          :label="t('dashboards.queryForVariable') + variable.name"
        >
          <UTextarea
            v-model="variable.query"
            :disabled="disabled"
            :placeholder="t('dashboards.enterTheQueryThatLoadsTheseChoices')"
            :rows="2"
            class="w-full font-mono"
          />
        </UFormField>
      </div>
    </section>
    <section class="space-y-space-md">
      <h3 class="text-sm font-semibold text-highlighted">
        {{ t('dashboards.panelSources') }}
      </h3>
      <div
        v-for="panel in dashboard.panels.filter(item => panelUsesQueries(item.type))"
        :key="panel.id"
        class="space-y-space-sm"
      >
        <UFormField :label="panel.title">
          <ResourceSelect
            path="data-sources"
            :model-value="choice(panel)"
            :extra-items="items"
            :disabled="disabled"
            :aria-label="t('dashboards.mapSourceFor') + panel.title"
            :placeholder="t('common.selectASourceOrVariable')"
            class="w-full"
            @update:model-value="assign(panel, $event)"
          />
        </UFormField>
        <UFormField
          v-if="editableQueries.has(panel.id)"
          :label="t('dashboards.queryFor') + panel.title"
        >
          <UTextarea
            v-model="panel.query"
            :disabled="disabled"
            :placeholder="t('dashboards.enterASupportedQueryForThisPanel')"
            :rows="2"
            class="w-full font-mono"
          />
        </UFormField>
        <p
          v-if="panel.note"
          class="text-xs text-muted"
        >
          {{ panel.note }}
        </p>
      </div>
    </section>
  </div>
</template>
