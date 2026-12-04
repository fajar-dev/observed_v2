<script setup lang="ts">
import type { NavigationMenuItem } from '@nuxt/ui'
import { documentationSections } from '../domain/catalog'
import { documentation } from '../infrastructure/documentation-catalog'

const { t } = useLocalization()

const emit = defineEmits<{ navigate: [] }>()
const query = useDocumentationSearch()
const groups = computed<NavigationMenuItem[][]>(() => [
  [
    {
      get label() {
        return t('documentation.documentation')
      },
      icon: 'i-lucide-book-open',
      to: '/docs',
      exact: true,
      onSelect: () => emit('navigate')
    }
  ],
  ...documentationSections
    .map((section) => {
      const pages = documentation.filter(
        page =>
          page.markdown
          && page.path !== '/docs'
          && page.section === section
          && page.searchable.includes(query.value.trim().toLowerCase())
      )

      return pages.length
        ? [
            {
              type: 'label' as const,
              label: section
            },
            ...pages.map(page => ({
              label: page.title,
              to: page.path,
              exact: true,
              onSelect: () => emit('navigate')
            }))
          ]
        : []
    })
    .filter(group => group.length)
])
</script>

<template>
  <nav :aria-label="t('documentation.documentationNavigation')">
    <UInput
      v-model="query"
      icon="i-lucide-search"
      :placeholder="t('documentation.searchDocumentation')"
      :aria-label="t('documentation.searchDocumentation')"
      class="mb-space-lg w-full"
    />
    <UNavigationMenu
      as="div"
      :items="groups"
      orientation="vertical"
      variant="link"
      highlight
      color="primary"
      class="w-full"
      :ui="{ list: 'gap-space-xxs', link: 'py-space-sm', label: 'mt-space-lg text-xs font-semibold', linkLabel: 'whitespace-normal' }"
    />
    <p
      v-if="groups.length === 1 && query"
      class="p-space-md text-sm text-muted"
    >
      {{ t('documentation.noMatchingDocuments') }}
    </p>
  </nav>
</template>
