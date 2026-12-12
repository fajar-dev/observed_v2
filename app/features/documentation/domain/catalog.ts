import { parseDocumentationSource } from './source'
import type { DocumentationSourceMetadata } from './source'
import { documentationSection, documentationOrder } from './navigation'
import { product } from '#shared/config/product'

export interface DocumentationHeading {
  id: string
  text: string
  depth: number
  children?: DocumentationHeading[]
}

export { documentationSections } from './navigation'

export function flattenDocumentationHeadings(
  headings: DocumentationHeading[]
): DocumentationHeading[] {
  return headings.flatMap(heading => [
    heading,
    ...flattenDocumentationHeadings(heading.children || [])
  ])
}

export interface DocumentationPage {
  file: string
  path: string
  title: string
  section: string
  description: string
  body: string
  searchable: string
  markdown: boolean
}

const sections: Record<string, string> = {
  guides: 'User guides',
  installation: 'Installation',
  settings: 'Settings',
  operations: 'Operations',
  architecture: 'Architecture',
  development: 'Development',
  reference: 'Reference',
  ai: 'AI agents',
  examples: 'Examples'
}

export function documentationPath(file: string) {
  const slug = file.replace(/\.(?:md|json)$/i, '').replace(/(?:^|\/)README$/i, '')

  return '/docs' + (slug ? '/' + slug : '')
}

export type DocumentationSummary = Omit<DocumentationPage, 'body' | 'searchable'>

function indexEntry(file: string, metadata: DocumentationSourceMetadata): DocumentationSummary {
  return {
    ...metadata,
    file,
    path: documentationPath(file),
    section: documentationSection(file) ?? sections[file.split('/')[0]!] ?? 'Overview'
  }
}

function ordered<T extends DocumentationSummary>(pages: T[]): T[] {
  return pages.sort(
    (a, b) =>
      documentationOrder(a.file) - documentationOrder(b.file)
      || a.title.localeCompare(b.title, 'en')
  )
}

export function createDocumentationIndex(
  sources: Record<string, DocumentationSourceMetadata>
): DocumentationSummary[] {
  return ordered(Object.entries(sources).map(([file, metadata]) => indexEntry(file, metadata)))
}

export function createDocumentationCatalog(sources: Record<string, string>): DocumentationPage[] {
  return ordered(
    Object.entries(sources).map(([file, source]) => {
      const parsed = parseDocumentationSource(file, source)

      return {
        ...indexEntry(file, parsed),
        ...parsed
      }
    })
  )
}

/** Only resolve known bundled documents; never read arbitrary filesystem paths. */
export function resolveDocumentationLink(
  href: string,
  file: string,
  pages: readonly Pick<DocumentationPage, 'file' | 'path'>[]
) {
  const value = href.trim()

  if (!value || value.startsWith('#')) {
    return value
  }

  if (/^(?:https?:|mailto:)/i.test(value)) {
    return value
  }

  if (/^[a-z][a-z\d+.-]*:/i.test(value) || value.startsWith('//')) {
    return undefined
  }

  if (value.startsWith('/') && !value.startsWith('/docs/')) {
    return value
  }

  const base = 'https://documentation.invalid/docs/' + file
  const url = new URL(value, base)

  if (url.origin !== 'https://documentation.invalid') {
    return undefined
  }

  let target: string

  try {
    target = decodeURIComponent(url.pathname).replace(/^\/docs\//, '')
  } catch {
    return undefined
  }

  const page = pages.find(item => item.file === target || item.path === url.pathname)

  if (page) {
    return page.path + url.search + url.hash
  }

  return new URL(value, product.repositoryUrl + '/blob/main/docs/' + file).href
}

/** Resolve only bundled documentation images, without reading arbitrary paths. */
export function resolveDocumentationImage(
  src: string,
  file: string,
  assets: Record<string, string>
) {
  const value = src.trim()

  if (!value || /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(value)) {
    return undefined
  }

  const url = new URL(value, 'https://documentation.invalid/docs/' + file)

  if (url.origin !== 'https://documentation.invalid' || !url.pathname.startsWith('/docs/assets/')) {
    return undefined
  }

  try {
    return assets[decodeURIComponent(url.pathname.slice('/docs/'.length))]
  } catch {
    return undefined
  }
}
