import { getRequestURL, getResponseHeader, getResponseStatus } from 'h3'
import {
  formatApiSuccess,
  formatApiFailure,
  isApplicationApiPath
} from '~~/server/http/response-formatter'

/** Format JSON only; binary streams, exports, redirects and asset responses stay native. */
export default defineNitroPlugin((app) => {
  app.hooks.hook('beforeResponse', (event, response) => {
    if (!isApplicationApiPath(getRequestURL(event).pathname) || event.method === 'OPTIONS') {
      return
    }

    const code = getResponseStatus(event)
    const body = response.body
    const mediaType = String(getResponseHeader(event, 'content-type') || '').split(';')[0]
    const plainJson =
      body === null
      || Array.isArray(body)
      || (typeof body === 'object'
        && body !== null
        && Object.getPrototypeOf(body) === Object.prototype)
      || typeof body === 'boolean'
      || typeof body === 'number'

    if (
      code === 204
      || code === 304
      || (code >= 300 && code < 400)
      || (mediaType && mediaType !== 'application/json')
      || !plainJson
    ) {
      return
    }

    response.body =
      code >= 400 ? formatApiFailure({ statusCode: code }) : formatApiSuccess(body, code)
  })
})
