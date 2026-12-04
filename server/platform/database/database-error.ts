import { ApplicationError } from '~~/server/domain/application-error'

/** Keep driver details internal and preserve intentional application errors. */
export function databaseFailure(error: unknown): Error {
  if (error instanceof ApplicationError) {
    return error
  }

  let failure = error as {
    code?: string
    cause?: unknown
  } | null

  for (let depth = 0; depth < 5 && failure && !failure.code && failure.cause; depth++) {
    failure = failure.cause as typeof failure
  }

  const code = failure?.code

  if (code === '42P01' || code === '42703') {
    return new ApplicationError({
      statusCode: 503,
      statusMessage:
        'Database schema does not match this application. Check installation requirements.',
      cause: error
    })
  }

  if (code === '23505') {
    return new ApplicationError({
      statusCode: 409,
      statusMessage: 'A record with this name or identity already exists'
    })
  }

  if (code === '23503' || code === '23001') {
    return new ApplicationError({
      statusCode: 409,
      statusMessage: 'A referenced resource is missing or still in use. Reload and try again.'
    })
  }

  if (code === '23514' || code === '23502' || code === '22P02') {
    return new ApplicationError({
      statusCode: 422,
      statusMessage: 'The record contains invalid values'
    })
  }

  return new ApplicationError({
    statusCode: 503,
    statusMessage: 'Database operation failed. Try again shortly.',
    cause: error
  })
}
