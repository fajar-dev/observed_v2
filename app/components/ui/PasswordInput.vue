<script setup lang="ts">
defineOptions({ inheritAttrs: false })
const model = defineModel<string>({ default: '' })
const props = withDefaults(
  defineProps<{
    disabled?: boolean
    visibilityLabel?: string
  }>(),
  { visibilityLabel: 'password' }
)
const visible = ref(false)
</script>

<template>
  <UInput
    v-bind="$attrs"
    v-model="model"
    :type="visible ? 'text' : 'password'"
    :disabled="disabled"
    :ui="{ trailing: 'pe-space-xs' }"
  >
    <template #trailing>
      <UButton
        :icon="visible ? 'i-lucide-eye-off' : 'i-lucide-eye'"
        :aria-label="(visible ? 'Hide ' : 'Show ') + props.visibilityLabel"
        :aria-pressed="visible"
        type="button"
        size="sm"
        color="neutral"
        variant="ghost"
        :disabled="disabled"
        @click="visible = !visible"
      />
    </template>
  </UInput>
</template>
