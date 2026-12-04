<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'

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
const { t, locale, setLocale } = useLocalization()
const items = computed<DropdownMenuItem[]>(() => [
  {
    label: 'English',
    type: 'checkbox',
    checked: locale.value === 'en',
    onSelect: () => setLocale('en')
  },
  {
    label: 'Bahasa Indonesia',
    type: 'checkbox',
    checked: locale.value === 'id',
    onSelect: () => setLocale('id')
  }
])
</script>

<template>
  <UDropdownMenu
    :items="items"
    :content="{ side: props.side, align: props.collapsed ? 'end' : 'start' }"
  >
    <UButton
      v-bind="$attrs"
      icon="i-lucide-languages"
      :aria-label="t('common.language')"
      :label="props.collapsed ? undefined : t('common.language')"
      :square="props.collapsed"
      :size="props.size"
      color="neutral"
      :variant="props.variant"
    />
  </UDropdownMenu>
</template>
