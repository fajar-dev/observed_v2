import type { AuthConfiguration } from '#shared/domain/auth'

/** One shared Nuxt-owned configuration request for sign-in and Profile. */
export function useAuthConfiguration() {
  const api = useApiRequest()

  return useAsyncData(
    'auth-config',
    (_app, { signal }) => api<AuthConfiguration>('auth/config', { signal }),
    { server: false }
  )
}
