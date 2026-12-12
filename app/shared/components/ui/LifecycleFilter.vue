<script setup lang="ts">
const { t } = useLocalization()
const model = defineModel<'active' | 'deleted'>({ required: true })
const items = computed(() => [
  {
    label: t('common.activeItems'),
    value: 'active'
  },
  {
    label: t('common.deletedItems'),
    value: 'deleted'
  }
])
</script>

<template>
  <USelect
    v-model="model"
    :items="items"
    :aria-label="t('common.filterLifecycle')"
    size="sm"
  />
</template>
