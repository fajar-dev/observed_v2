/** The HTTP status is repeated as code; exactly one of data/error is present. */
export type ApiSuccess<T> = {
  success: true
  code: number
  message: string
  data: T
}

export type ApiFailure = {
  success: false
  code: number
  message: string
  error: {
    message?: string
    stack: string[]
  }
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure

/** Reject malformed transport responses instead of passing them into feature state. */
export function unwrapApiResponse<T>(value: ApiResponse<T>): T {
  if (!value || value.success !== true || !Number.isInteger(value.code) || !('data' in value)) {
    throw new Error('Invalid API response')
  }

  return value.data
}
