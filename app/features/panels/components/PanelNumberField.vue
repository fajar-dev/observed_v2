<script setup lang="ts">
const value = defineModel<number | undefined>()
const { translate } = useLocalization()
defineProps<{
  label: string
  help?: string
  placeholder?: string
  min?: number
  max?: number
  step?: number
}>()

function update(input: unknown) {
  const number = input === '' || input === null || input === undefined ? undefined : Number(input)
  value.value = number !== undefined && !Number.isFinite(number) ? undefined : number
}
</script>

<template>
  <UFormField :label="label">
    <template
      v-if="help"
      #hint
    >
      <PanelFieldHelp :text="help" />
    </template>
    <UInput
      :model-value="value"
      type="number"
      :aria-label="label"
      :placeholder="placeholder ?? translate('Auto')"
      :min="min"
      :max="max"
      :step="step ?? 'any'"
      class="w-full"
      @update:model-value="update"
    />
  </UFormField>
</template>
