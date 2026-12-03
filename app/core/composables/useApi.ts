import type { RequestOptions } from '~/core/http/application-api'

export { apiErrorMessage, apiErrorStatus } from '~/core/http/api-error'

export function useApiRequest() {
  const api = useNuxtApp().$applicationApi

  return <T>(path: string, options?: RequestOptions) => api.request<T>(path, options)
}
