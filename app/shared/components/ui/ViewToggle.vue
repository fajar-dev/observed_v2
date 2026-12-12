<script setup lang="ts">
const { t } = useLocalization()

const view = defineModel<string>({ required: true })
</script>

<template>
  <UFieldGroup
    :aria-label="t('common.collectionDisplay')"
    role="group"
  >
    <UButton
      v-for="item in [{ value: 'list', label: t('common.listView'), icon: 'i-lucide-list' }, { value: 'grid', label: t('common.gridView'), icon: 'i-lucide-grid-2x2' }]"
      :key="item.value"
      size="sm"
      :icon="item.icon"
      :aria-label="item.label"
      :aria-pressed="view === item.value"
      color="neutral"
      :variant="view === item.value ? 'soft' : 'ghost'"
      square
      :class="view === item.value ? 'text-highlighted' : 'text-muted'"
      @click="view = item.value"
    />
  </UFieldGroup>
</template>
