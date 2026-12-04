<script setup lang="ts">
import { allVariableValue } from '#shared/utils/dashboard-variables'

const { t } = useLocalization()

const {
  draft, sources, variables, variablesLoading, selectVariable
} = useDashboardEditor()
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
          :placeholder="'Select ' + (variable.label || variable.name).toLowerCase()"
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
          :placeholder="t('dashboards.enter') + (variable.label || variable.name).toLowerCase()"
          :model-value="String(variables[variable.name] ?? variable.current)"
          :aria-label="variable.label || variable.name"
          class="w-field-sm max-w-full"
          @update:model-value="variables[variable.name] = String($event)"
        />
        <USelect
          v-else
          size="sm"
          :placeholder="'Select ' + (variable.label || variable.name).toLowerCase()"
          :model-value="String(variables[variable.name] ?? variable.current)"
          :items="variable.values.map(value => ({ label: variable.type === 'datasource' ? sources.find(source => source.id === value)?.name ?? value : value, value }))"
          :aria-label="variable.label || variable.name"
          :loading="variablesLoading"
          class="w-field-sm max-w-full"
          @update:model-value="selectVariable(variable, $event)"
        />
      </UFormField>
    </div>
  </div>
</template>
