<script setup lang="ts">
import type { PanelOptions } from '#shared/domain/panel'
import { readPanelImage } from '~/features/panels/infrastructure/panel-image-file'

const options = defineModel<PanelOptions>({ required: true })
const mode = ref(options.value.imageSource?.startsWith('data:') ? 'upload' : 'url')
const url = ref(mode.value === 'url' ? (options.value.imageSource ?? '') : '')
const embedded = ref(mode.value === 'upload' ? options.value.imageSource : undefined)
const file = ref<File | null>(null)
const busy = ref(false)
const error = ref('')
let generation = 0
watch(mode, () => {
  generation++
  busy.value = false
  error.value = ''
  options.value.imageSource = mode.value === 'url' ? url.value : embedded.value
})
watch(url, (value) => {
  if (mode.value === 'url') {
    options.value.imageSource = value
  }
})
watch(file, async (value) => {
  const current = ++generation
  error.value = ''

  if (!value) {
    busy.value = false
    embedded.value = undefined

    if (mode.value === 'upload') {
      options.value.imageSource = undefined
    }

    return
  }

  busy.value = true

  try {
    const source = await readPanelImage(value)

    if (current !== generation) {
      return
    }

    embedded.value = source
    options.value.imageSource = source

    if (!options.value.imageAlt) {
      options.value.imageAlt = value.name.slice(0, 500)
    }
  } catch (cause) {
    if (current === generation) {
      error.value = cause instanceof Error ? cause.message : 'The image could not be uploaded.'
    }
  } finally {
    if (current === generation) {
      busy.value = false
    }
  }
})
onBeforeUnmount(() => {
  generation++
})
useErrorToast(error, 'Image needs attention')

function remove() {
  file.value = null
  embedded.value = undefined
  options.value.imageSource = undefined
}
</script>

<template>
  <section class="space-y-space-md border-t border-default pt-space-lg">
    <h3 class="text-sm font-semibold text-highlighted">
      Image
    </h3>
    <UFormField label="Image source">
      <USelect
        v-model="mode"
        :items="[{ label: 'Image URL', value: 'url' }, { label: 'Upload image', value: 'upload' }]"
        placeholder="Choose an image source"
        class="w-full"
      />
    </UFormField>
    <UFormField
      v-if="mode === 'url'"
      label="Image URL"
    >
      <UInput
        v-model="url"
        placeholder="https://example.com/image.png"
        type="url"
        class="w-full"
      />
    </UFormField>
    <template v-else>
      <UFormField label="Image file">
        <UFileUpload
          v-model="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          label="Choose or drop an image"
          description="PNG, JPEG, WebP, or GIF · up to 512 KB"
          icon="i-lucide-image"
          :disabled="busy"
          class="w-full"
        />
      </UFormField>
      <p
        v-if="busy"
        class="text-xs text-muted"
      >
        Preparing image…
      </p>
      <UButton
        v-if="embedded && !file"
        label="Remove image"
        icon="i-lucide-x"
        color="neutral"
        variant="ghost"
        size="sm"
        @click="remove"
      />
      <p class="text-xs text-muted">
        Uploaded images are saved with the dashboard.
      </p>
    </template>
    <UFormField label="Alternative text">
      <UInput
        v-model="options.imageAlt"
        placeholder="Describe the image"
        class="w-full"
      />
    </UFormField>
    <UFormField label="Image fit">
      <USelect
        v-model="options.imageFit"
        :items="[{ label: 'Fit inside panel', value: 'contain' }, { label: 'Fill panel', value: 'cover' }]"
        placeholder="Fit inside panel"
        class="w-full"
      />
    </UFormField>
  </section>
</template>
