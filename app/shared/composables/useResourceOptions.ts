/** Complete, minimal option catalogs have no pagination and never reuse table responses. */
export function useResourceOptions<T>(path: string) {
  const api = useApiRequest()

  return useAsyncData<T[]>('observe:options:' + path, () => api<T[]>(path), {
    server: false,
    default: () => []
  })
}
