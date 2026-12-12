<script setup lang="ts">
const { t } = useLocalization()

defineOptions({ inheritAttrs: false })
const props = withDefaults(
  defineProps<{
    collapsed?: boolean
    side?: 'top' | 'right' | 'bottom'
    size?: 'sm' | 'md'
    variant?: 'soft' | 'ghost'
  }>(),
  {
    collapsed: true,
    side: 'bottom',
    size: 'md',
    variant: 'soft'
  }
)
const items = useAppearanceMenuItems()
</script>

<template>
  <UDropdownMenu
    :items="items"
    :content="{ side: props.side, align: props.collapsed ? 'end' : 'start' }"
  >
    <UButton
      v-bind="$attrs"
      icon="i-lucide-sun-moon"
      :aria-label="t('common.appearance')"
      :label="props.collapsed ? undefined : t('common.appearance')"
      :square="props.collapsed"
      :size="props.size"
      color="neutral"
      :variant="props.variant"
    />
  </UDropdownMenu>
</template>
