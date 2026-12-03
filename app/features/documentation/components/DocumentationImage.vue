<script setup lang="ts">
defineOptions({ inheritAttrs: false })
defineProps<{
  src?: string
  alt?: string
}>()
</script>

<template>
  <a
    v-if="src"
    :href="src"
    target="_blank"
    rel="noopener noreferrer"
    :aria-label="'Open full-size image: ' + (alt || 'Documentation screenshot')"
  >
    <img
      v-bind="$attrs"
      :src="src"
      :alt="alt || ''"
      loading="lazy"
      decoding="async"
    >
  </a>
</template>
