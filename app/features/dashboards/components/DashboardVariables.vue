<script setup lang="ts">
import { allVariableValue } from '#shared/utils/dashboard-variables'

const { t } = useLocalization()

const { draft, variables, variablesLoading, selectVariable } = useDashboardEditor()
</script>

<template>
  <div
    v-if="draft.variables?.some(variable => !variable.hidden)"
    class="px-space-xs pt-space-xs pb-space-sm"
  >
    <div class="flex flex-wrap items-center gap-space-lg">
      <UFormField
        v-for="variable in draft.variables?.filter(variable => !variable.hidden)"
        :key="variable.name"
        :label="variable.label || variable.name"
        class="flex min-w-none max-w-full flex-wrap items-center gap-space-sm md:flex-nowrap"
        :ui="{ container: 'mt-none' }"
      >
        <USelectMenu
          v-if="variable.multi"
          size="sm"
          :placeholder="t('dashboards.selectVariable', { name: variable.label || variable.name })"
          :model-value="Array.isArray(variables[variable.name]) ? variables[variable.name] as string[] : [String(variables[variable.name] ?? variable.current)].filter(Boolean)"
          :items="[{ label: t('dashboards.all'), value: allVariableValue }, ...variable.values.map(value => ({ label: value, value }))].filter(item => variable.includeAll || item.value !== allVariableValue)"
          value-key="value"
          multiple
          :aria-label="variable.label || variable.name"
          :loading="variablesLoading"
          class="w-field-sm max-w-full"
          @update:model-value="selectVariable(variable, $event)"
        />
        <UInput
          v-else-if="variable.type === 'textbox'"
          size="sm"
          :placeholder="t('dashboards.enterVariable', { name: variable.label || variable.name })"
          :model-value="String(variables[variable.name] ?? variable.current)"
          :aria-label="variable.label || variable.name"
          class="w-field-sm max-w-full"
          @update:model-value="variables[variable.name] = String($event)"
        />
        <ResourceSelect
          v-else-if="variable.type === 'datasource'"
          path="data-sources"
          size="sm"
          :model-value="String(variables[variable.name] ?? variable.current)"
          :aria-label="variable.label || variable.name"
          :placeholder="t('common.selectADataSource')"
          class="w-field-sm max-w-full"
          @update:model-value="selectVariable(variable, $event)"
        />
        <USelect
          v-else
          size="sm"
          :placeholder="t('dashboards.selectVariable', { name: variable.label || variable.name })"
          :model-value="String(variables[variable.name] ?? variable.current)"
          :items="variable.values.map(value => ({ label: value, value }))"
          :aria-label="variable.label || variable.name"
          :loading="variablesLoading"
          class="w-field-sm max-w-full"
          @update:model-value="selectVariable(variable, $event)"
        />
      </UFormField>
    </div>
  </div>
</template>
