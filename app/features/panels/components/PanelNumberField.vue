<script setup lang="ts">
const value = defineModel<number | undefined>()
const props = withDefaults(
  defineProps<{
    label: string
    placeholder?: string
    min?: number
    max?: number
    step?: number
  }>(),
  { placeholder: 'Auto' }
)

function update(input: unknown) {
  const number = input === '' || input === null || input === undefined ? undefined : Number(input)
  value.value = number !== undefined && !Number.isFinite(number) ? undefined : number
}
</script>

<template>
  <UFormField :label="label">
    <UInput
      :model-value="value"
      type="number"
      :aria-label="label"
      :placeholder="props.placeholder"
      :min="min"
      :max="max"
      :step="step ?? 'any'"
      class="w-full"
      @update:model-value="update"
    />
  </UFormField>
</template>
