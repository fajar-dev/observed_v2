<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'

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
const colorMode = useColorMode()
const options = [
  {
    get label() {
      return t('common.light')
    },
    value: 'light',
    icon: 'i-lucide-sun'
  },
  {
    get label() {
      return t('common.dark')
    },
    value: 'dark',
    icon: 'i-lucide-moon'
  },
  {
    get label() {
      return t('common.system')
    },
    value: 'system',
    icon: 'i-lucide-monitor'
  }
] as const
const items = computed<DropdownMenuItem[]>(() =>
  options.map(option => ({
    label: option.label,
    icon: option.icon,
    type: 'checkbox',
    checked: colorMode.preference === option.value,
    onSelect: () => {
      colorMode.preference = option.value
    }
  }))
)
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
