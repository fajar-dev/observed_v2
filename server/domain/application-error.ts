export interface ApplicationFailure {
  statusCode: number
  statusMessage: string
  data?: { message: string }
  code?: string
  cause?: unknown
}

/** Application failures carry transport-neutral status metadata for HTTP adapters. */
export class ApplicationError extends Error {
  readonly code?: string

  readonly statusCode: number

  readonly statusMessage: string

  readonly data?: { message: string }

  constructor(failure: ApplicationFailure) {
    super(failure.statusMessage, { cause: failure.cause })
    this.code = failure.code
    this.name = 'ApplicationError'
    this.statusCode = failure.statusCode
    this.statusMessage = failure.statusMessage
    this.data = failure.data
  }
}
