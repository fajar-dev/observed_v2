import { unwrapApiResponse } from '#shared/transport/api-response'
import type { ApiResponse } from '#shared/transport/api-response'
import type { RequestOptions } from '~/shared/application/api-request'
import { ApplicationApi } from '~/shared/http/application-api'
import { SessionRenewal } from '~/shared/http/session-renewal'

export default defineNuxtPlugin<{ applicationApi: ApplicationApi }>((app) => {
  let expiring: Promise<void> | undefined
  const fetcher = async <T>(path: string, options?: RequestOptions): Promise<T> => {
    if (options?.responseType === 'stream') {
      const response = await $fetch.raw(path, {
        ...options,
        async onResponse({ response }) {
          if (
            !response.ok
            && response.headers.get('content-type')?.includes('application/json')
            && response._data instanceof ReadableStream
          ) {
            response._data = await new Response(response._data).json()
          }
        }
      })

      if (response._data) {
        Object.defineProperty(response._data, 'queryContentType', {
          value: response.headers.get('content-type') ?? ''
        })
      }

      return response._data as T
    }

    return unwrapApiResponse(await $fetch<ApiResponse<T>>(path, options))
  }

  const renewal = new SessionRenewal(fetcher, async (action) => {
    await (import.meta.client && navigator.locks
      ? navigator.locks.request('observe-refresh', action)
      : action())
  })

  function expired(): Promise<void> {
    expiring ??= app
      .runWithContext(async () => {
        useState('auth-user').value = null
        clearNuxtData()

        if (useRoute().path !== '/sign-in' && !isDocumentationRoute(useRoute().path)) {
          await navigateTo('/sign-in')
        }
      })
      .finally(() => {
        expiring = undefined
      })

    return expiring
  }

  return {
    provide: { applicationApi: new ApplicationApi(fetcher, () => renewal.renew(), expired) }
  }
})
