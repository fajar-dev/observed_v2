import type { PublicConfiguration } from '#shared/domain/application-config'
import { unwrapApiResponse } from '#shared/transport/api-response'
import type { ApiResponse } from '#shared/transport/api-response'
import { configureTimeZone } from '~/shared/utils/date-time'

export default defineNuxtPlugin(() => {
  let initialized = false
  let loading: Promise<void> | undefined

  addRouteMiddleware(
    'application-time-zone',
    async (to) => {
      if (isDocumentationRoute(to.path) || initialized) {
        return
      }

      loading ??= $fetch<ApiResponse<PublicConfiguration>>('/api/config')
        .then((response) => {
          const settings = unwrapApiResponse(response)
          configureTimeZone(settings.timeZone)
          initialized = true
        })
        .finally(() => {
          loading = undefined
        })
      await loading
    },
    { global: true }
  )
})
