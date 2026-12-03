<script setup lang="ts">
import type { NavigationMenuItem } from '@nuxt/ui'
import { documentationSections } from '../domain/catalog'
import { documentation } from '../infrastructure/documentation-catalog'

const emit = defineEmits<{ navigate: [] }>()
const query = useDocumentationSearch()
const groups = computed<NavigationMenuItem[][]>(() => [
  [
    {
      label: 'Documentation',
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
  <nav aria-label="Documentation navigation">
    <UInput
      v-model="query"
      icon="i-lucide-search"
      placeholder="Search documentation"
      aria-label="Search documentation"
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
      No matching documents.
    </p>
  </nav>
</template>
