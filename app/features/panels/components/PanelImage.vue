<script setup lang="ts">
import { panelImageSourceIssue } from '#shared/domain/panel-image'

const props = defineProps<{
  source?: string
  alt?: string
  fit?: 'contain' | 'cover'
}>()
const failed = ref(false)
const valid = computed(() => props.source && !panelImageSourceIssue(props.source))
watch(
  () => props.source,
  () => {
    failed.value = false
  }
)
</script>

<template>
  <div
    class="relative flex min-h-none min-w-none flex-fill items-center justify-center overflow-hidden"
    aria-label="Image panel"
  >
    <img
      v-if="valid && !failed"
      :key="source"
      :src="source"
      :alt="alt || 'Panel image'"
      :style="{ objectFit: fit ?? 'contain' }"
      class="absolute inset-none h-full w-full"
      referrerpolicy="no-referrer"
      @error="failed = true"
    >
    <UEmpty
      v-else
      icon="i-lucide-image"
      :title="failed ? 'Image unavailable' : 'Choose an image'"
      :description="failed ? 'Check the URL or upload another image.' : 'Use an image URL or upload a file in the panel editor.'"
      size="sm"
      class="min-h-none max-w-full flex-fill overflow-auto"
    />
  </div>
</template>
