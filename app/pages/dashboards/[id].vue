<script setup lang="ts">
definePageMeta({
  layout: 'application',
  key: route => route.path
})
</script>

<template>
  <DashboardEditorView />
</template>
