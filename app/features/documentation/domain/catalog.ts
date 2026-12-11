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

function plainText(value: string) {
  return value
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[`*_]/g, '')
    .trim()
}

export function documentationPath(file: string) {
  const slug = file.replace(/\.(?:md|json)$/i, '').replace(/(?:^|\/)README$/i, '')

  return '/docs' + (slug ? '/' + slug : '')
}

export function createDocumentationCatalog(sources: Record<string, string>): DocumentationPage[] {
  return Object.entries(sources)
    .map(([file, source]) => {
      const markdown = file.endsWith('.md')
      const heading = markdown ? source.match(/^# (.+)\r?\n/) : undefined
      const title = heading ? plainText(heading[1]!) : file.split('/').at(-1)!
      const body = markdown
        ? source.slice(heading?.[0].length || 0).trim()
        : '````json\n' + source + '\n````'
      const paragraph = body.split(/\n\s*\n/).find(block => /^[A-Za-z]/.test(block))

      return {
        file,
        path: documentationPath(file),
        title,
        section: documentationSection(file) ?? sections[file.split('/')[0]!] ?? 'Overview',
        description: markdown && paragraph ? plainText(paragraph.replace(/\s+/g, ' ')) : '',
        body,
        searchable: plainText(title + ' ' + source).toLowerCase(),
        markdown
      }
    })
    .sort(
      (first, second) =>
        documentationOrder(first.file) - documentationOrder(second.file)
        || first.title.localeCompare(second.title, 'en')
    )
}

/** Only resolve known bundled documents; never read arbitrary filesystem paths. */
export function resolveDocumentationLink(href: string, file: string, pages: DocumentationPage[]) {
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
