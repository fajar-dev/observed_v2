import { apiErrorStatus, apiRequiresSessionRenewal } from './api-error'

export type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  body?: Record<string, unknown>
  signal?: AbortSignal
  headers?: Record<string, string>
  responseType?: 'stream'
  query?: Record<string, string | number | boolean | undefined>
}
export type ApiFetcher = <T>(path: string, options?: RequestOptions) => Promise<T>
const publicAuthPaths = new Set([
  'auth/session',
  'auth/config',
  'auth/refresh',
  'auth/sign-in',
  'auth/mfa/verify',
  'auth/setup',
  'auth/sign-out'
])

export class ApplicationApi {
  constructor(
    private readonly fetcher: ApiFetcher,
    private readonly renew: () => Promise<void>,
    private readonly expired: () => Promise<void>
  ) {}

  renewSession() {
    return this.renew()
  }

  async request<T>(path: string, options?: RequestOptions): Promise<T> {
    const url = '/api/' + path

    try {
      return await this.fetcher<T>(url, options)
    } catch (error) {
      if (
        !apiRequiresSessionRenewal(error)
        || publicAuthPaths.has(path)
        || options?.signal?.aborted
      ) {
        throw error
      }

      try {
        await this.renew()
      } catch (failure) {
        if (apiErrorStatus(failure) === 401) {
          await this.expired()
        }

        throw failure
      }

      try {
        return await this.fetcher<T>(url, options)
      } catch (failure) {
        if (apiRequiresSessionRenewal(failure)) {
          await this.expired()
        }

        throw failure
      }
    }
  }
}
