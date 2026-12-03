type ApiFailure = {
  response?: { headers?: Pick<Headers, 'get'> }
  data?: {
    data?: { message?: string }
    statusMessage?: string
  }
  statusCode?: number
  status?: number
  statusMessage?: string
  message?: string
}
export function apiErrorMessage(error: unknown): string {
  if (!error) {
    return 'The request could not be completed.'
  }

  const failure = error as ApiFailure

  return (
    failure.data?.data?.message
    || failure.data?.statusMessage
    || failure.statusMessage
    || failure.message
    || 'The request could not be completed.'
  )
}

export function apiErrorStatus(error: unknown): number | undefined {
  const failure = error as ApiFailure | null

  return failure?.statusCode ?? failure?.status
}

/** Only an HTTP authentication challenge can trigger automatic session renewal. */
export function apiRequiresSessionRenewal(error: unknown): boolean {
  const failure = error as ApiFailure | null
  const challenge = failure?.response?.headers?.get('www-authenticate') || ''

  return apiErrorStatus(error) === 401 && /^Bearer(?:\s|$)/i.test(challenge)
}
