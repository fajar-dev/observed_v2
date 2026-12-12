<script setup lang="ts">
import { useClipboard } from '@vueuse/core'
import { useScrollspy } from '@nuxt/ui/composables/useScrollspy'
import type { DocumentationHeading } from '../domain/catalog'
import { documentationSections, flattenDocumentationHeadings } from '../domain/catalog'
import {
  documentation,
  findDocumentationPage,
  loadDocumentationPage
} from '../infrastructure/documentation-catalog'

const { t } = useLocalization()

const route = useRoute()
const metadata = findDocumentationPage(route.path)!
const {
  data: content,
  error: loadError,
  refresh: reload
} = await useAsyncData('documentation:' + route.path, () => loadDocumentationPage(route.path), {
  server: false
})
const page = computed(() => content.value ?? metadata)
useErrorToast(loadError, () => t('documentation.couldNotLoadDocumentation'))
let disposed = false
onScopeDispose(() => {
  disposed = true
})
const headings = shallowRef<DocumentationHeading[]>([])
const { activeHeadings, updateHeadings } = useScrollspy()
const toc = computed(() =>
  flattenDocumentationHeadings(headings.value).map(heading => ({
    label: heading.text,
    to: '#' + heading.id,
    active: activeHeadings.value.includes(heading.id),
    class: heading.depth > 2 ? 'ps-space-md' : undefined
  }))
)
const siblings = [
  documentation.find(item => item.path === '/docs')!,
  ...documentationSections.flatMap(section =>
    documentation.filter(item => item.markdown && item.path !== '/docs' && item.section === section)
  )
]
const position = siblings.findIndex(item => item.path === metadata.path)
const previous = siblings[position - 1]
const next = siblings[position + 1]
const { copy, copied } = useClipboard({ legacy: true })
const { add } = useNotifications()
usePageSeo(metadata.title, metadata.description || t('documentation.observedDocumentation'))

async function acceptHeadings(value: DocumentationHeading[]) {
  headings.value = value
  await nextTick()

  if (disposed) {
    return
  }

  updateHeadings(
    flattenDocumentationHeadings(value)
      .map(heading => document.getElementById(heading.id))
      .filter((element): element is HTMLElement => !!element)
  )
}

async function copyPage() {
  try {
    if (!content.value) {
      return
    }

    await copy('# ' + content.value.title + '\n\n' + content.value.body)
  } catch {
    add({
      get title() {
        return t('documentation.couldNotCopyPage')
      },
      get description() {
        return t('documentation.allowClipboardAccessInYourBrowserAndTryAgain')
      },
      color: 'error'
    })
  }
}
</script>

<template>
  <UPage :ui="{ root: 'lg:gap-space-xxl', center: 'min-w-none' }">
    <main
      id="documentation-content"
      class="min-w-none pb-space-page"
      tabindex="-1"
    >
      <UPageHeader
        :title="page.title"
        :headline="page.section"
        :ui="{ root: 'py-space-xl', title: 'font-heading text-display', headline: 'text-primary' }"
      >
        <template #links>
          <UButton
            :label="copied ? t('documentation.copied') : t('documentation.copyPage')"
            :icon="copied ? 'i-lucide-check' : 'i-lucide-copy'"
            color="neutral"
            variant="ghost"
            size="sm"
            :disabled="!content"
            @click="copyPage"
          />
        </template>
      </UPageHeader>
      <UPageBody class="min-w-none">
        <UButton
          v-if="loadError"
          :label="t('overview.tryAgain')"
          color="neutral"
          variant="soft"
          @click="reload()"
        />
        <USkeleton
          v-else-if="!content"
          class="h-placeholder w-full"
        />
        <DocumentationArticle
          v-else
          :page="content"
          @headings="acceptHeadings"
        />
      </UPageBody>
      <USeparator class="my-space-xxl" />
      <div
        class="flex flex-wrap justify-between gap-space-md"
        :aria-label="t('documentation.adjacentDocumentationPages')"
      >
        <UButton
          v-if="previous"
          :to="previous.path"
          :label="previous.title"
          icon="i-lucide-arrow-left"
          color="neutral"
          variant="link"
          class="min-w-none whitespace-normal text-start"
        />
        <UButton
          v-if="next"
          :to="next.path"
          :label="next.title"
          trailing-icon="i-lucide-arrow-right"
          color="neutral"
          variant="link"
          class="ms-auto min-w-none whitespace-normal text-end"
        />
      </div>
    </main>
    <template #right>
      <UPageAside :ui="{ root: 'py-space-xl' }">
        <nav
          v-if="toc.length"
          :aria-label="t('documentation.onThisPage')"
        >
          <p class="mb-space-md text-sm font-semibold text-highlighted">
            {{ t('documentation.onThisPage') }}
          </p>
          <UPageAnchors
            as="div"
            class="border-s border-default ps-space-md"
            :links="toc"
            :ui="{ list: 'space-y-space-xs', link: 'text-sm' }"
          />
        </nav>
      </UPageAside>
    </template>
  </UPage>
</template>
