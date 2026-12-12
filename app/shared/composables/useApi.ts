import type { RequestOptions } from '~/shared/application/api-request'
import { RequestScope } from '~/shared/application/request-scope'

export { apiErrorMessage, apiErrorStatus } from '~/shared/http/api-error'

export function useApiRequest() {
  const api = useNuxtApp().$applicationApi
  const scoped = getCurrentScope() ? new RequestScope(api) : api

  if (scoped instanceof RequestScope) {
    onScopeDispose(() => scoped.dispose())
  }

  return <T>(path: string, options?: RequestOptions) =>
    options?.signal ? api.request<T>(path, options) : scoped.request<T>(path, options)
}
