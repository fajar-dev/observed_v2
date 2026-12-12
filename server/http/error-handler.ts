import defaultErrorHandler, { defineNitroErrorHandler } from 'nitropack/runtime/error'
import { getRequestURL, send, setResponseHeader, setResponseStatus } from 'h3'
import { formatApiFailure, isApplicationApiPath } from './response-formatter'

export default defineNitroErrorHandler((error, event) => {
  if (!isApplicationApiPath(getRequestURL(event).pathname)) {
    return defaultErrorHandler(error, event)
  }

  const body = formatApiFailure(error)
  setResponseStatus(event, body.code)
  setResponseHeader(event, 'Content-Type', 'application/json; charset=utf-8')
  setResponseHeader(event, 'Cache-Control', 'no-store')
  setResponseHeader(event, 'X-Content-Type-Options', 'nosniff')

  return send(event, JSON.stringify(body))
})
