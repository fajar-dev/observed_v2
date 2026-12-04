<script setup lang="ts">
const { t } = useLocalization()

const model = defineModel<string>({ required: true })
defineProps<{
  autofocus?: boolean
  disabled?: boolean
}>()
const digits = ref<(number | undefined)[]>([])

watch(
  model,
  (value) => {
    if (value !== digits.value.map(digit => digit ?? '').join('')) {
      digits.value = Array.from(value, digit => Number(digit))
    }
  },
  { immediate: true }
)

function update(value: (number | undefined)[]) {
  digits.value = value
  model.value = value.map(digit => digit ?? '').join('')
}
</script>

<template>
  <UPinInput
    :model-value="digits"
    type="number"
    :length="6"
    size="md"
    otp
    placeholder="○"
    :autofocus="autofocus"
    :disabled="disabled"
    role="group"
    :aria-label="t('auth.authenticatorCode')"
    @update:model-value="update"
  />
</template>
