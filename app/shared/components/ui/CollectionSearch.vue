<script setup lang="ts">
defineProps<{ label: string }>()
const search = defineModel<string>({ required: true })
</script>

<template>
  <UInput
    v-model="search"
    :placeholder="label"
    :aria-label="label"
    icon="i-lucide-search"
    size="sm"
    class="w-full sm:max-w-search"
  />
</template>
