<script setup lang="ts">
const { t } = useLocalization()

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
    :aria-label="t('documentation.openFullSizeImage') + (alt || t('documentation.documentationScreenshot'))"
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
