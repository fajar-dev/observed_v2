<script setup lang="ts">
import type { DashboardVariable } from '#shared/domain/variable'
import { variableWithType } from '#shared/utils/dashboard-variable-settings'

const { t, localizeChoices } = useLocalization()
const { data: sources } = useDataSources()
const { draft, addVariable, updateVariable } = useDashboardEditor()
const expanded = ref<string[]>([])
const items = computed(() =>
  (draft.value.variables ?? []).map((variable, index) => ({
    label: variable.label || variable.name,
    value: String(index),
    variable,
    index
  }))
)
watch(
  () => items.value.length,
  (length, previous) => {
    if (length > previous) {
      expanded.value = [String(length - 1)]
    }
  }
)

function types(variable: DashboardVariable) {
  const choices: {
    label: string
    value: NonNullable<DashboardVariable['type']>
  }[] = [
    {
      label: t('dashboards.manualValues'),
      value: 'custom'
    },
    {
      label: t('dashboards.influxQuery'),
      value: 'query'
    },
    {
      label: t('dashboards.dataSource'),
      value: 'datasource'
    }
  ]

  return variable.type && !['custom', 'query', 'datasource'].includes(variable.type)
    ? [
        ...choices,
        {
          label: localizeChoices([variable.type])[0]!.label,
          value: variable.type
        }
      ]
    : choices
}

function setType(variable: DashboardVariable, type: NonNullable<DashboardVariable['type']>) {
  Object.assign(
    variable,
    variableWithType(
      variable,
      type,
      sources.value.map(source => source.id)
    )
  )
}

const variableSourceItems = computed(() => [
  ...(draft.value.variables ?? [])
    .filter(variable => variable.type === 'datasource')
    .map(variable => ({
      label: t('dashboards.variablePrefix') + (variable.label || variable.name),
      value: 'variable:' + variable.name
    }))
])

function variableSource(variable: DashboardVariable) {
  const choices = draft.value.variables?.filter(item => item.type === 'datasource') ?? []
  const binding =
    variable.dataSourceVariable === undefined && choices.length === 1
      ? choices[0]!.name
      : variable.dataSourceVariable

  return binding ? 'variable:' + binding : variable.dataSourceId || sources.value[0]?.id
}

function setVariableSource(variable: DashboardVariable, value: string) {
  variable.dataSourceVariable = value.startsWith('variable:')
    ? value.slice('variable:'.length)
    : null
  variable.dataSourceId = value.startsWith('variable:') ? null : value
}
</script>

<template>
  <div class="space-y-space-lg">
    <div class="flex items-center gap-space-sm text-sm text-muted">
      <span>{{ t('dashboards.sensorFiltersSummary') }}</span><FieldHelp
        :text="t('dashboards.sensorFiltersHelp')"
      />
    </div>
    <UEmpty
      v-if="!items.length"
      :title="t('dashboards.noSensorFilters')"
      :description="t('dashboards.sensorFiltersEmptyHelp')"
      size="sm"
    />
    <UAccordion
      v-model="expanded"
      :items="items"
      type="multiple"
      :unmount-on-hide="false"
    >
      <template #body="{ item }">
        <div class="space-y-space-md pb-space-lg">
          <div class="flex items-start gap-space-sm">
            <UFormField
              :label="t('dashboards.name')"
              class="flex-fill"
            >
              <UInput
                v-model="item.variable.name"
                :placeholder="t('common.instance')"
                class="w-full"
              />
            </UFormField><UButton
              size="sm"
              icon="i-lucide-trash-2"
              :aria-label="t('dashboards.removeVariable')"
              color="error"
              variant="ghost"
              @click="draft.variables?.splice(item.index, 1)"
            />
          </div>
          <UFormField :label="t('dashboards.displayLabel')">
            <UInput
              v-model="item.variable.label"
              :placeholder="t('dashboards.instance')"
              class="w-full"
            />
          </UFormField>
          <UFormField :label="t('dashboards.variableType')">
            <USelect
              :placeholder="t('common.selectVariableType')"
              :model-value="item.variable.type ?? 'custom'"
              :items="types(item.variable)"
              class="w-full"
              @update:model-value="setType(item.variable, $event)"
            />
          </UFormField>
          <template v-if="item.variable.type === 'query'">
            <UFormField :label="t('dashboards.dataSource')">
              <ResourceSelect
                path="data-sources"
                :placeholder="t('common.selectADataSource')"
                :model-value="variableSource(item.variable)"
                :extra-items="variableSourceItems"
                class="w-full"
                @update:model-value="setVariableSource(item.variable, $event)"
              />
            </UFormField>
            <UFormField :label="t('dashboards.variableQuery')">
              <UTextarea
                v-model="item.variable.query"
                :rows="5"
                class="w-full font-mono"
                :placeholder="t('common.bucketsOrAMetadataQueryReturningOneColumn')"
              />
            </UFormField>
          </template>
          <div
            v-if="['custom', 'query'].includes(item.variable.type ?? 'custom')"
            class="flex flex-wrap gap-space-lg"
          >
            <UCheckbox
              v-model="item.variable.multi"
              :label="t('dashboards.allowMultipleValues')"
            /><UCheckbox
              v-model="item.variable.includeAll"
              :label="t('dashboards.includeAllOption')"
            />
          </div>
          <UFormField
            v-if="item.variable.type !== 'query' && item.variable.type !== 'datasource'"
            :label="t('dashboards.values')"
            hint="Comma separated"
          >
            <UInput
              :placeholder="t('common.api01Api02')"
              :model-value="item.variable.values.join(', ')"
              class="w-full"
              @change="updateVariable(item.variable, ($event.target as HTMLInputElement).value)"
            />
          </UFormField>
          <UFormField :label="t('dashboards.defaultValue')">
            <ResourceSelect
              v-if="item.variable.type === 'datasource'"
              v-model="item.variable.current"
              path="data-sources"
              :placeholder="t('common.selectADefaultValue')"
              class="w-full"
            />
            <USelect
              v-else
              v-model="item.variable.current"
              :placeholder="t('common.selectADefaultValue')"
              :items="item.variable.values"
              class="w-full"
            />
          </UFormField>
        </div>
      </template>
    </UAccordion>
    <UButton
      size="sm"
      :label="t('dashboards.addVariable')"
      icon="i-lucide-plus"
      color="neutral"
      variant="soft"
      :disabled="items.length >= 20"
      @click="addVariable"
    />
  </div>
</template>
