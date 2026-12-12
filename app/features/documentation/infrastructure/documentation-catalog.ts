import { createDocumentationIndex } from '../domain/catalog'
import type { DocumentationSourceMetadata } from '../domain/source'
import { DocumentationRepository } from '../application/documentation-repository'

const metadata = import.meta.glob<DocumentationSourceMetadata>('~~/docs/**/*.{md,json}', {
  query: '?documentation-metadata',
  import: 'default',
  eager: true
})
const documents = import.meta.glob<string>('~~/docs/**/*.{md,json}', {
  query: '?raw',
  import: 'default'
})
const fileName = (file: string) => file.slice(file.lastIndexOf('/docs/') + '/docs/'.length)
export const documentation = createDocumentationIndex(
  Object.fromEntries(Object.entries(metadata).map(([file, value]) => [fileName(file), value]))
)
const repository = new DocumentationRepository(
  documentation,
  Object.fromEntries(Object.entries(documents).map(([file, loader]) => [fileName(file), loader]))
)
export const loadDocumentationPage = (path: string) => repository.load(path)
export const searchDocumentation = (query: string, signal: AbortSignal) =>
  repository.search(query, signal)
export function findDocumentationPage(path: string) {
  return documentation.find(page => page.path === path.replace(/\/$/, ''))
}

const images = import.meta.glob<string>('~~/docs/assets/**/*.{png,jpg,jpeg,webp}', {
  query: '?url',
  import: 'default',
  eager: true
})

export const documentationImages = Object.fromEntries(
  Object.entries(images).map(([file, url]) => [
    file.slice(file.lastIndexOf('/docs/') + '/docs/'.length),
    url
  ])
)
