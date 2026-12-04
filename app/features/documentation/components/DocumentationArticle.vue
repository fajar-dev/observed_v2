<script setup lang="ts">
import {
  ProseH1,
  ProseH2,
  ProseH3,
  ProseH4,
  ProseP,
  ProseA,
  ProseUl,
  ProseOl,
  ProseLi,
  ProsePre,
  ProseCode,
  ProseTable,
  ProseThead,
  ProseTbody,
  ProseTr,
  ProseTh,
  ProseTd,
  ProseBlockquote,
  ProseHr,
  ProseStrong,
  ProseEm
} from '#components'
import { MarkdownDocument } from '@comark/vue'
import { Mermaid } from '@comark/vue/plugins/mermaid'
import DocumentationImage from './DocumentationImage.vue'
import type { NodeTransform } from 'comark'
import type { DocumentationPage, DocumentationHeading } from '../domain/catalog'
import { resolveDocumentationLink, resolveDocumentationImage } from '../domain/catalog'
import { documentation, documentationImages } from '../infrastructure/documentation-catalog'

const { t } = useLocalization()

const props = defineProps<{ page: DocumentationPage }>()
const emit = defineEmits<{ headings: [DocumentationHeading[]] }>()
const { document, headings, error, loading } = useDocumentationDocument(() => props.page.body)
useErrorToast(error, () => t('documentation.couldNotLoadDocumentation'))
watch(headings, value => emit('headings', value), { flush: 'post' })
const components = {
  h1: ProseH1,
  h2: ProseH2,
  h3: ProseH3,
  h4: ProseH4,
  p: ProseP,
  a: ProseA,
  ul: ProseUl,
  ol: ProseOl,
  li: ProseLi,
  pre: ProsePre,
  code: ProseCode,
  table: ProseTable,
  thead: ProseThead,
  tbody: ProseTbody,
  tr: ProseTr,
  th: ProseTh,
  td: ProseTd,
  blockquote: ProseBlockquote,
  hr: ProseHr,
  strong: ProseStrong,
  em: ProseEm,
  img: DocumentationImage,
  mermaid: Mermaid
}
const transformNode: NodeTransform = ({ tag, props: attributes }) => {
  if (tag === 'img' && typeof attributes.src === 'string') {
    return {
      props: {
        ...attributes,
        src: resolveDocumentationImage(attributes.src, props.page.file, documentationImages),
        loading: 'lazy',
        decoding: 'async'
      }
    }
  }

  if (tag === 'a' && typeof attributes.href === 'string') {
    const href = resolveDocumentationLink(attributes.href, props.page.file, documentation)

    return {
      props: {
        ...attributes,
        href
      }
    }
  }
}
</script>

<template>
  <article
    class="documentation-article min-w-none"
    :aria-label="t('documentation.documentContent')"
  >
    <div
      v-if="loading"
      class="space-y-space-md"
      role="status"
      :aria-label="t('documentation.loadingDocumentation')"
    >
      <USkeleton class="h-control-md w-full" />
      <USkeleton class="h-control-md w-full" />
      <USkeleton class="h-control-md w-summary max-w-full" />
    </div>
    <MarkdownDocument
      v-else-if="document"
      :value="document"
      :components="components"
      :transform-node="transformNode"
    />
  </article>
</template>
