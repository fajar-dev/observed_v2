import type { ApiRequest, RequestOptions } from './api-request'

/** Own browser work independently of the transport and reject late results after disposal. */
export class RequestScope implements ApiRequest {
  private readonly controller = new AbortController()

  constructor(private readonly api: ApiRequest) {}

  dispose() {
    this.controller.abort()
  }

  async request<T>(path: string, options?: RequestOptions): Promise<T> {
    const signal = options?.signal
      ? AbortSignal.any([this.controller.signal, options.signal])
      : this.controller.signal
    signal.throwIfAborted()
    const result = await this.api.request<T>(path, {
      ...options,
      signal
    })
    signal.throwIfAborted()

    return result
  }
}
