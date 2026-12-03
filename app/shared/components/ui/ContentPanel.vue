<script setup lang="ts">
defineProps<{
  title?: string
}>()
</script>

<template>
  <UCard
    data-content-panel
    :ui="{ root: 'min-w-none overflow-hidden rounded-xl shadow-card', header: 'flex items-center justify-between gap-space-md px-space-lg py-space-sm sm:px-space-lg sm:py-space-sm', body: 'p-none sm:p-none', footer: 'px-space-lg py-space-md sm:px-space-lg sm:py-space-md' }"
  >
    <template
      v-if="title || $slots.header"
      #header
    >
      <slot name="header">
        <h2 class="text-sm font-semibold text-highlighted">
          {{ title }}
        </h2>
      </slot>
      <slot name="actions" />
    </template>
    <slot />
    <template
      v-if="$slots.footer"
      #footer
    >
      <slot name="footer" />
    </template>
  </UCard>
</template>
