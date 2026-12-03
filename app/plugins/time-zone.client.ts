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

      loading ??= $fetch<{ timeZone: string }>('/api/observe/auth/time-zone')
        .then((settings) => {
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
