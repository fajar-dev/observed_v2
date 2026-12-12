import { getApplication } from '~~/server/bootstrap/application'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')

  try {
    const result = await getApplication().health.check()

    if (result.status === 'ok') {
      return result
    }
  } catch (cause) {
    throw createError({
      statusCode: 503,
      statusMessage: 'Service unavailable',
      cause
    })
  }

  throw createError({
    statusCode: 503,
    statusMessage: 'Service unavailable'
  })
})
