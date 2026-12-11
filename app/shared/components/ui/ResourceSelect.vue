<script setup lang="ts">
const { t } = useLocalization()
const props = withDefaults(
  defineProps<{
    modelValue?: string | null
    path: string
    placeholder?: string
    extraItems?: {
      label: string
      value: string
    }[]
    filters?: Record<string, string | undefined>
    valueKey?: 'id' | 'name'
  }>(),
  {
    valueKey: 'id',
    extraItems: () => []
  }
)
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
const model = computed({
  get: () => props.modelValue ?? undefined,
  set: (value) => {
    if (typeof value === 'string') {
      emit('update:modelValue', value)
    }
  }
})
const endpoint = props.path.endsWith('/options') ? props.path : props.path + '/options'
const { data, status, error } = useResourceOptions<{
  id: string
  name: string
  type?: string
}>(endpoint)
const items = computed(() => [
  ...props.extraItems,
  ...data.value
    .filter(item => !props.filters?.type || item.type === props.filters.type)
    .map(item => ({
      label: item.name,
      value: item[props.valueKey]
    }))
])
useErrorToast(error)
</script>

<template>
  <USelectMenu
    v-model="model"
    role="combobox"
    :virtualize="items.length > 100"
    :items="items"
    value-key="value"
    :placeholder="placeholder ?? t('common.selectAnOption')"
    :loading="status === 'pending'"
  />
</template>
