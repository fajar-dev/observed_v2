<script setup lang="ts">
import type { PanelOptions } from '#shared/domain/panel'
import { readPanelImage } from '~/features/panels/infrastructure/panel-image-file'

const { t } = useLocalization()

const props = defineProps<{
  sourceOnly?: boolean
  containOnly?: boolean
}>()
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

async function upload(value: File | null | undefined) {
  file.value = value ?? null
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
      error.value = cause instanceof Error ? cause.message : t('panels.theImageCouldNotBeUploaded')
    }
  } finally {
    if (current === generation) {
      busy.value = false
    }
  }
}

watch(
  () => options.value.imageSource,
  (source) => {
    const current = mode.value === 'url' ? url.value : embedded.value

    if ((source ?? '') === (current ?? '')) {
      return
    }

    generation++
    busy.value = false
    error.value = ''
    file.value = null
    embedded.value = source?.startsWith('data:') ? source : undefined
    url.value = source && !source.startsWith('data:') ? source : ''
    mode.value = source?.startsWith('data:') ? 'upload' : 'url'
  }
)
onBeforeUnmount(() => {
  generation++
})
useErrorToast(error, () => t('panels.imageNeedsAttention'))

function remove() {
  file.value = null
  embedded.value = undefined
  options.value.imageSource = undefined
}
</script>

<template>
  <section class="space-y-space-md border-t border-default pt-space-lg">
    <h3 class="text-sm font-semibold text-highlighted">
      {{ t('panels.image') }}
    </h3>
    <UFormField :label="t('panels.imageSource')">
      <USelect
        v-model="mode"
        :items="[{ label: t('panels.imageUrl'), value: 'url' }, { label: t('panels.uploadImage'), value: 'upload' }]"
        :placeholder="t('panels.chooseAnImageSource')"
        class="w-full"
      />
    </UFormField>
    <UFormField
      v-if="mode === 'url'"
      :label="t('panels.imageUrl')"
    >
      <UInput
        v-model="url"
        placeholder="https://example.com/image.png"
        type="url"
        class="w-full"
      />
    </UFormField>
    <template v-else>
      <UFormField :label="t('panels.imageFile')">
        <UFileUpload
          :model-value="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          :label="t('panels.chooseOrDropAnImage')"
          :description="t('panels.pngJpegWebpOrGifUpTo512Kb')"
          icon="i-lucide-image"
          :disabled="busy"
          class="w-full"
          @update:model-value="upload"
        />
      </UFormField>
      <p
        v-if="busy"
        class="text-xs text-muted"
      >
        {{ t('panels.preparingImage') }}
      </p>
      <UButton
        v-if="embedded && !file"
        :label="t('panels.removeImage')"
        icon="i-lucide-x"
        color="neutral"
        variant="ghost"
        size="sm"
        @click="remove"
      />
      <p class="text-xs text-muted">
        {{ t('panels.uploadedImagesAreSavedWithTheDashboard') }}
      </p>
    </template>
    <UFormField
      v-if="!props.sourceOnly"
      :label="t('panels.alternativeText')"
    >
      <UInput
        v-model="options.imageAlt"
        :placeholder="t('panels.describeTheImage')"
        class="w-full"
      />
    </UFormField>
    <UFormField
      v-if="!props.sourceOnly && !props.containOnly"
      :label="t('panels.imageFit')"
    >
      <USelect
        v-model="options.imageFit"
        :items="[{ label: t('panels.fitInsidePanel'), value: 'contain' }, { label: t('panels.fillPanel'), value: 'cover' }]"
        :placeholder="t('panels.fitInsidePanel')"
        class="w-full"
      />
    </UFormField>
  </section>
</template>
