import { createDocumentationCatalog } from '../domain/catalog'

const documents = import.meta.glob<string>('~~/docs/**/*.{md,json}', {
  query: '?raw',
  import: 'default',
  eager: true
})

export const documentation = createDocumentationCatalog(
  Object.fromEntries(
    Object.entries(documents).map(([file, content]) => [
      file.slice(file.lastIndexOf('/docs/') + '/docs/'.length),
      content
    ])
  )
)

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
