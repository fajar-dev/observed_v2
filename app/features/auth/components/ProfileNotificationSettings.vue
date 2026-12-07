<script setup lang="ts">
const { t } = useLocalization()
const controlId = useId()
const descriptionId = useId()
const soundHintId = useId()
defineProps<{
  enabled: boolean
  busy?: boolean
}>()
defineEmits<{
  update: [enabled: boolean]
  preview: []
}>()
</script>

<template>
  <ContentPanel :title="t('auth.notifications')">
    <div class="space-y-space-lg p-space-lg">
      <div class="rounded-lg bg-muted/60 p-space-md">
        <div class="flex items-center gap-space-md">
          <div
            class="flex size-control-lg shrink-none items-center justify-center rounded-md bg-default text-primary"
          >
            <UIcon
              name="i-lucide-bell-ring"
              class="size-icon-md"
              aria-hidden="true"
            />
          </div>
          <label
            :for="controlId"
            class="min-w-none flex-fill cursor-pointer text-sm font-medium text-highlighted"
          >{{ t('auth.alertPopUps') }}</label>
          <USwitch
            :id="controlId"
            :model-value="enabled"
            :disabled="busy"
            :aria-describedby="descriptionId"
            class="shrink-none"
            @update:model-value="$emit('update', $event)"
          />
        </div>
        <p
          :id="descriptionId"
          class="mt-space-sm text-xs leading-relaxed text-muted"
        >
          {{ t('auth.showAlertUpdatesOnScreenYourInboxStaysActive') }}
        </p>
      </div>
      <div class="flex flex-col gap-space-md sm:flex-row sm:items-center">
        <p
          :id="soundHintId"
          class="min-w-none flex-fill text-xs leading-relaxed text-muted"
        >
          {{ t('notifications.soundInteractionHint') }}
        </p>
        <UButton
          :label="t('notifications.testSound')"
          :aria-describedby="soundHintId"
          icon="i-lucide-volume-2"
          size="sm"
          color="neutral"
          variant="soft"
          :disabled="busy || !enabled"
          class="shrink-none self-start sm:self-center"
          @click="$emit('preview')"
        />
      </div>
    </div>
  </ContentPanel>
</template>
