<script setup lang="ts">
defineProps<{
  title: string
  description?: string
  icon?: string
}>()
</script>

<template>
  <UContainer
    data-application-page
    :ui="{ base: 'w-full max-w-full px-none sm:px-none lg:px-none' }"
    class="flex min-h-full min-w-none flex-col gap-space-lg bg-default"
  >
    <slot name="header">
      <ContentToolbar
        :title="title"
        :description="description"
        :icon="icon"
      >
        <slot name="actions" />
      </ContentToolbar>
    </slot>
    <div class="flex min-w-none flex-col gap-space-lg px-space-lg pb-space-lg lg:px-space-xl">
      <slot />
    </div>
    <div
      v-if="$slots.footer"
      class="mt-auto"
    >
      <slot name="footer" />
    </div>
  </UContainer>
</template>
