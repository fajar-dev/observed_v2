<script setup lang="ts">
defineProps<{ text: string }>()
</script>

<template>
  <FieldHelp :text="text" />
</template>
