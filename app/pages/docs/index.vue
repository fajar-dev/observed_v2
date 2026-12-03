<script setup lang="ts">
definePageMeta({
  layout: 'documentation',
  key: route => route.path,
  validate: route => route.path.replace(/\/$/, '') === '/docs'
})
</script>

<template>
  <DocumentationView />
</template>
