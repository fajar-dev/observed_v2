export type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  body?: Record<string, unknown>
  signal?: AbortSignal
  headers?: Record<string, string>
  responseType?: 'stream'
  query?: Record<string, string | number | boolean | undefined>
}

export interface ApiRequest {
  request<T>(path: string, options?: RequestOptions): Promise<T>
}

export type ApiFetcher = <T>(path: string, options?: RequestOptions) => Promise<T>
