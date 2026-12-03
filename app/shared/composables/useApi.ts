import type { RequestOptions } from '~/shared/http/application-api'

export { apiErrorMessage, apiErrorStatus } from '~/shared/http/api-error'

export function useApiRequest() {
  const api = useNuxtApp().$applicationApi

  return <T>(path: string, options?: RequestOptions) => api.request<T>(path, options)
}
