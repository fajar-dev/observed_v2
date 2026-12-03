<script setup lang="ts">
defineProps<{
  title: string
  description?: string
  dashboard?: boolean
  compact?: boolean
  icon?: string
}>()
</script>

<template>
  <UContainer
    class="application-content"
    :class="dashboard ? 'application-dashboard' : compact ? 'application-management' : 'space-y-space-xl'"
  >
    <slot name="header">
      <ContentToolbar
        v-if="compact"
        :title="title"
        :description="description"
        :icon="icon"
      >
        <slot name="actions" />
      </ContentToolbar>
      <UPageHeader
        v-else
        :title="title"
        :description="description"
      >
        <template #links>
          <slot name="actions" />
        </template>
      </UPageHeader>
    </slot>
    <slot />
  </UContainer>
</template>
