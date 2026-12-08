<script setup lang="ts">
definePageMeta({
  layout: 'application',
  contentFooter: 'page',
  key: route => route.path
})
</script>

<template>
  <DashboardEditorView />
</template>
