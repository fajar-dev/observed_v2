<script setup lang="ts">
const { t, translate } = useLocalization()

const props = withDefaults(
  defineProps<{
    label: string
    resource?: 'item' | 'panel' | 'dashboard' | 'alert rule' | 'data source' | 'Alert Hook' | 'user'
    mode?: 'remove' | 'trash' | 'permanent'
    loading?: boolean
    error?: string
  }>(),
  {
    resource: 'item',
    mode: 'remove'
  }
)
const open = defineModel<boolean>('open', { required: true })
defineEmits<{ confirm: [] }>()
const title = computed(() =>
  props.mode === 'permanent'
    ? t('common.deletePermanently')
    : props.mode === 'trash'
      ? t('common.moveToDeleted')
      : t('common.removeResource', { value1: translate(props.resource) })
)
const question = computed(() =>
  props.mode === 'remove'
    ? t('common.removeResource', { value1: props.label })
    : title.value + ': ' + props.label
)
const dialogUi = {
  content: (defaults: string) => [
    defaults
      .split(/\s+/)
      .filter(name => !/(^|:)max-w-/.test(name))
      .join(' '),
    'max-w-confirmation rounded-xl sm:max-w-confirmation'
  ],
  header: 'hidden',
  body: () => 'flex-fill overflow-y-auto p-space-xl'
}
useErrorToast(
  () => (open.value ? props.error : ''),
  () => t('common.couldNotRemoveItem')
)
</script>

<template>
  <UModal
    v-model:open="open"
    :title="question"
    :close="false"
    :dismissible="!loading"
    :ui="dialogUi"
  >
    <template #body>
      <div class="space-y-space-lg text-center">
        <div
          class="mx-auto grid size-feature place-items-center rounded-full bg-error-soft text-error"
        >
          <UIcon
            name="i-lucide-trash-2"
            class="size-icon-lg"
          />
        </div>
        <div class="space-y-space-xs">
          <h2 class="text-base font-semibold text-highlighted">
            {{ title }}
          </h2>
          <p
            class="line-clamp-summary break-words text-sm leading-relaxed text-muted"
            :title="label"
          >
            {{ label }}
          </p>
        </div>
        <p
          v-if="mode !== 'remove'"
          class="text-xs leading-relaxed text-muted"
        >
          {{ mode === 'permanent' ? t('common.permanentDeleteHint') : t('common.softDeleteHint') }}
        </p>
        <div class="grid grid-cols-pair gap-space-md">
          <UButton
            size="md"
            block
            :label="t('common.cancel')"
            color="neutral"
            variant="ghost"
            :disabled="loading"
            @click="open = false"
          />
          <UButton
            size="md"
            block
            :label="mode === 'permanent' ? t('common.deletePermanently') : mode === 'trash' ? t('common.moveToDeleted') : t('common.remove')"
            color="error"
            :loading="loading"
            @click="$emit('confirm')"
          />
        </div>
      </div>
    </template>
  </UModal>
</template>
