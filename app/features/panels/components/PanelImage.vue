<script setup lang="ts">
import { panelImageSourceIssue } from '#shared/domain/panel-image'

const { t } = useLocalization()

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
    :aria-label="t('panels.imagePanel')"
  >
    <img
      v-if="valid && !failed"
      :key="source"
      :src="source"
      :alt="alt || t('panels.panelImage')"
      :style="{ objectFit: fit ?? 'contain' }"
      class="absolute inset-none h-full w-full"
      referrerpolicy="no-referrer"
      @error="failed = true"
    >
    <UEmpty
      v-else
      icon="i-lucide-image"
      :title="failed ? t('panels.imageUnavailable') : t('panels.chooseAnImage')"
      :description="failed ? t('panels.checkTheUrlOrUploadAnotherImage') : t('panels.useAnImageUrlOrUploadAFileInThePanelEditor')"
      size="sm"
      class="min-h-none max-w-full flex-fill overflow-auto"
    />
  </div>
</template>
