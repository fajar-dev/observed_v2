<script setup lang="ts">
import type { NavigationMenuItem } from '@nuxt/ui'
import { documentationSections } from '../domain/catalog'
import { documentation, searchDocumentation } from '../infrastructure/documentation-catalog'

const { t } = useLocalization()

const emit = defineEmits<{ navigate: [] }>()
const query = useDocumentationSearch()
const matches = shallowRef<Set<string>>()
const loading = ref(false)
const failure = ref<unknown>()
useErrorToast(failure, () => t('documentation.couldNotLoadDocumentation'))
watch(
  query,
  async (value, _old, cleanup) => {
    const controller = new AbortController()
    cleanup(() => controller.abort())
    matches.value = undefined
    failure.value = undefined

    if (!value.trim()) {
      loading.value = false

      return
    }

    loading.value = true

    try {
      const results = await searchDocumentation(value, controller.signal)

      if (!controller.signal.aborted) {
        matches.value = new Set(results)
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        failure.value = error
      }
    } finally {
      if (!controller.signal.aborted) {
        loading.value = false
      }
    }
  },
  { immediate: true }
)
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
          && (!query.value.trim()
            || matches.value?.has(page.path)
            || page.title.toLowerCase().includes(query.value.trim().toLowerCase()))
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
      :loading="loading"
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
      v-if="groups.length === 1 && query && !loading"
      class="p-space-md text-sm text-muted"
    >
      {{ t('documentation.noMatchingDocuments') }}
    </p>
  </nav>
</template>
