<script setup lang="ts">
defineProps<{ text: string }>()
</script>

<template>
  <UTooltip
    :text="text"
    :disable-closing-trigger="true"
    :ignore-non-keyboard-focus="false"
  >
    <UButton
      type="button"
      :aria-label="text"
      icon="i-lucide-circle-help"
      size="xs"
      color="neutral"
      variant="ghost"
      class="cursor-help text-muted hover:text-default"
    />
  </UTooltip>
</template>
