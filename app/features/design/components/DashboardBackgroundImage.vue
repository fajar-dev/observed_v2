<script setup lang="ts">
import { defaultPanelOptions } from '#shared/domain/panel'

const image = defineModel<string | undefined>()
const options = ref({
  ...defaultPanelOptions(),
  imageSource: image.value
})
watch(image, (value) => {
  options.value.imageSource = value
})
watch(
  () => options.value.imageSource,
  (value) => {
    image.value = value
  }
)
</script>

<template>
  <PanelImageOptions
    v-model="options"
    source-only
  />
</template>
