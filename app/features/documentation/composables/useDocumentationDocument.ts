import type { MaybeRefOrGetter } from 'vue'
import type { DocumentationHeading } from '../domain/catalog'
import { parseDocumentationMarkdown } from '../infrastructure/markdown'

type ParsedDocument = Awaited<ReturnType<typeof parseDocumentationMarkdown>>

export function useDocumentationDocument(source: MaybeRefOrGetter<string>) {
  const document = shallowRef<ParsedDocument>()
  const headings = shallowRef<DocumentationHeading[]>([])
  const error = shallowRef<unknown>()
  const loading = ref(true)

  watch(
    () => toValue(source),
    async (markdown, _previous, cleanup) => {
      let cancelled = false
      cleanup(() => {
        cancelled = true
      })
      loading.value = true
      document.value = undefined
      headings.value = []
      error.value = undefined

      try {
        const parsed = await parseDocumentationMarkdown(markdown)

        if (!cancelled) {
          document.value = parsed
          headings.value = parsed.meta.toc.links
        }
      } catch (cause) {
        if (!cancelled) {
          error.value = cause
        }
      } finally {
        if (!cancelled) {
          loading.value = false
        }
      }
    },
    { immediate: true }
  )

  return {
    document,
    headings,
    error,
    loading
  }
}
