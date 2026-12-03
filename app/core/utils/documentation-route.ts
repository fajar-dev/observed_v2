/** Public documentation pages are separate from authenticated application screens. */
export function isDocumentationRoute(path: string) {
  return (
    path === '/swagger/' || path === '/swagger' || path === '/docs' || path.startsWith('/docs/')
  )
}
