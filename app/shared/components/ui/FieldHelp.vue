<script setup lang="ts">
defineProps<{ text: string }>()
</script>

<template>
  <UTooltip :text="text">
    <button
      type="button"
      :aria-label="text"
      class="inline-flex cursor-help text-muted hover:text-default focus-visible:outline-primary"
    >
      <UIcon
        name="i-lucide-circle-help"
        class="size-icon-xs"
      />
    </button>
  </UTooltip>
</template>
