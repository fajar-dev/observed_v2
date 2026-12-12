<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'

const { t } = useLocalization()
const open = ref(false)
const appearance = useAppearanceMenuItems()
const languages = useLanguageMenuItems()

function closeAfterSelect(options: DropdownMenuItem[]): DropdownMenuItem[] {
  return options.map(option => ({
    ...option,
    onSelect: (event: Event) => {
      option.onSelect?.(event)
      open.value = false
    }
  }))
}

const items = computed<DropdownMenuItem[]>(() => [
  {
    label: t('common.documentation'),
    icon: 'i-lucide-book-open',
    to: '/docs',
    target: '_blank',
    external: true,
    rel: 'noopener noreferrer'
  },
  {
    label: t('common.appearance'),
    icon: 'i-lucide-sun-moon',
    children: closeAfterSelect(appearance.value)
  },
  {
    label: t('common.language'),
    icon: 'i-lucide-languages',
    children: closeAfterSelect(languages.value)
  }
])
</script>

<template>
  <UDropdownMenu
    v-model:open="open"
    :items="items"
    :content="{ align: 'end' }"
  >
    <UButton
      :aria-label="t('common.moreOptions')"
      icon="i-lucide-grip"
      color="neutral"
      variant="soft"
      size="sm"
      square
    />
  </UDropdownMenu>
</template>
