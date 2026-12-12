import { preserveApiKeyHeader } from '~~/server/http/api-key-headers'

export default defineNitroPlugin((app) => {
  const localFetch = app.localFetch.bind(app)
  app.localFetch = (input, init) => {
    const headers =
      typeof input === 'string' && input.startsWith('/api/')
        ? preserveApiKeyHeader(init?.headers)
        : undefined

    return localFetch(
      input,
      headers
        ? {
            ...init,
            headers
          }
        : init
    )
  }
})
