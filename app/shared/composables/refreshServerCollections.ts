/** Refresh mounted collection pages without changing their current filters or pagination. */
export function refreshServerCollections(...paths: string[]) {
  return refreshNuxtData(paths.map(path => 'observe:collection:' + path))
}
