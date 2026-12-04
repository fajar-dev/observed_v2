import { ApplicationApi } from '~/shared/http/application-api'
import { SessionRenewal } from '~/shared/http/session-renewal'

export default defineNuxtPlugin<{ applicationApi: ApplicationApi }>((app) => {
  let expiring: Promise<void> | undefined
  const fetcher = <T>(
    path: string,
    options?: import('~/shared/http/application-api').RequestOptions
  ) => $fetch<T>(path, options) as Promise<T>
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
