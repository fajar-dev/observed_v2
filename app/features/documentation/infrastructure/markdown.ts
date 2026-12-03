import { parseMarkdown } from '@comark/vue/parse'
import security from '@comark/vue/plugins/security'
import mermaid from '@comark/vue/plugins/mermaid'
import toc from '@comark/vue/plugins/toc'

const plugins = [
  security({
    allowedTags: [
      'h1',
      'h2',
      'h3',
      'h4',
      'h5',
      'h6',
      'p',
      'a',
      'ul',
      'ol',
      'li',
      'pre',
      'code',
      'table',
      'thead',
      'tbody',
      'tr',
      'th',
      'td',
      'blockquote',
      'hr',
      'strong',
      'em',
      'span',
      'br',
      'del',
      'img',
      'mermaid',
      'div'
    ]
  }),
  mermaid({
    theme: 'github-light',
    themeDark: 'github-dark'
  }),
  toc({ depth: 2 })
] as const

export function parseDocumentationMarkdown(markdown: string) {
  return parseMarkdown(markdown, { plugins })
}
