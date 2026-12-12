import { sanitizeLogData } from '../platform/logging/log-sanitizer.ts'
import type { ApiSuccess, ApiFailure } from '#shared/transport/api-response'

const failureMessages: Record<number, string> = {
  400: 'Bad request',
  401: 'Authentication required',
  403: 'Access denied',
  404: 'Resource not found',
  409: 'Conflict',
  410: 'Result no longer available',
  413: 'Request body too large',
  415: 'Unsupported media type',
  422: 'Invalid input',
  429: 'Too many requests',
  500: 'An unexpected server error occurred',
  502: 'The upstream service request failed',
  503: 'Service unavailable',
  504: 'The upstream service request timed out'
}

export function formatApiSuccess<T>(data: T, code = 200): ApiSuccess<T> {
  return {
    success: true,
    code,
    message: 'Request completed successfully',
    data
  }
}

/** Only expose sanitized call frames; omit raw causes and upstream payloads. */
export function formatApiFailure(failure: {
  statusCode?: number
  statusMessage?: string
  data?: unknown
  stack?: string
}): ApiFailure {
  const code =
    failure.statusCode && failure.statusCode >= 400 && failure.statusCode <= 599
      ? failure.statusCode
      : 500
  const safeMessage = failureMessages[code] || 'Request failed'
  const message = code >= 500 || code === 404 ? safeMessage : failure.statusMessage || safeMessage
  const detail =
    code < 500
    && failure.data
    && typeof failure.data === 'object'
    && 'message' in failure.data
    && typeof failure.data.message === 'string'
      ? failure.data.message
      : undefined

  const stack = (failure.stack || '')
    .split('\n')
    .filter(line => /^\s+at /.test(line))
    .slice(0, 20)
    .map(line => String(sanitizeLogData(line)))

  return {
    success: false,
    code,
    message,
    error: {
      ...(detail ? { message: detail } : {}),
      stack
    }
  }
}

export function isApplicationApiPath(path: string) {
  return (
    path === '/health'
    || ((path === '/api' || path.startsWith('/api/')) && !path.startsWith('/api/_nuxt_icon/'))
  )
}
